package com.tesis.asistente

import android.content.Context
import android.net.Uri
import android.os.Build
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.nehuatl.llamacpp.LlamaAndroid
import java.io.File

/**
 * Motor nativo de visión multimodal On-Device usando llama.cpp (llamacpp-kotlin 0.4.0).
 * Ejecuta Gemma 4 26B-A4B (.gguf) + proyector visual (mmproj-BF16.gguf) directamente en
 * cualquier dispositivo Android 64-bit usando mmap para evitar saturación de RAM.
 */
class GemmaLocalVisionEngine(private val context: Context) {

    companion object {
        private const val TAG = "GemmaLocalVisionEngine"
        private const val OCR_PROMPT =
            "Asistente visual para personas ciegas. Analiza la imagen en máximo 40 palabras: indica primero de dónde proviene el texto (ej. 'El texto proviene de una hoja y dice:') y lee textualmente lo que dice en español natural sin markdown. Si no hay texto visible, responde exactamente: 'No se detectó ningún texto frente a la cámara.'"
        private const val DESCRIBE_PROMPT =
            "Asistente visual para personas ciegas. Describe en máximo 35 palabras el objeto principal frente a la cámara: qué es, color, material y entorno cercano. Responde directo en español natural sin markdown ni introducciones."
    }

    private val mutex = Mutex()
    private val llama by lazy { LlamaAndroid(context.contentResolver) }
    private var activeContextId: Int? = null
    private var loadedModelPath: String? = null
    private var loadedMmprojPath: String? = null
    @Volatile
    private var activeTokenCollector: ((String) -> Unit)? = null

    private fun is64BitDevice(): Boolean {
        return Build.SUPPORTED_64_BIT_ABIS.isNotEmpty()
    }

    private suspend fun ensureContextLoaded(modelFile: File, mmprojFile: File): Int {
        if (!is64BitDevice()) {
            throw IllegalStateException("DEVICE_32BIT_UNSUPPORTED")
        }

        val modelPath = modelFile.absolutePath
        val mmprojPath = mmprojFile.absolutePath

        if (activeContextId != null && loadedModelPath == modelPath && loadedMmprojPath == mmprojPath) {
            return activeContextId!!
        }

        activeContextId?.let { oldId ->
            try {
                llama.releaseContext(oldId)
            } catch (_: Exception) {}
            activeContextId = null
        }

        val modelUri = Uri.fromFile(modelFile)
        val mmprojUri = Uri.fromFile(mmprojFile)

        val modelPfd = context.contentResolver.openFileDescriptor(modelUri, "r")
            ?: throw IllegalStateException("MODEL_FD_OPEN_FAILED")
        val mmprojPfd = context.contentResolver.openFileDescriptor(mmprojUri, "r") ?: run {
            try { modelPfd.close() } catch (_: Exception) {}
            throw IllegalStateException("MMPROJ_FD_OPEN_FAILED")
        }

        // JNI initContextWithFd duplica y cierra model_fd y mmproj_fd internamente
        val modelFd = modelPfd.detachFd()
        val mmprojFd = mmprojPfd.detachFd()

        val cpuThreads = Runtime.getRuntime().availableProcessors().coerceIn(4, 6)
        val config = mutableMapOf<String, Any>(
            "model" to modelUri.toString(),
            "model_fd" to modelFd,
            "mmproj_fd" to mmprojFd,
            "use_mmap" to true,
            "use_mlock" to false,
            "n_ctx" to 2048,
            "n_batch" to 512,
            "n_threads" to cpuThreads,
            "n_gpu_layers" to 0,
            "embedding" to false,
            "vocab_only" to false
        )

        val res = llama.startEngine(config) { token ->
            activeTokenCollector?.invoke(token)
        } ?: throw IllegalStateException("LLAMA_INIT_FAILED_MEMORY_OR_FORMAT")

        val ctxId = (res["contextId"] as? Number)?.toInt()
            ?: throw IllegalStateException("LLAMA_MISSING_CONTEXT_ID")

        activeContextId = ctxId
        loadedModelPath = modelPath
        loadedMmprojPath = mmprojPath
        Log.i(TAG, "Contexto SmolVLM2 inicializado con mmap. ctxId=$ctxId threads=$cpuThreads")
        return ctxId
    }

    suspend fun analyzeImage(
        modelFile: File,
        mmprojFile: File,
        imageFile: File,
        mode: String
    ): String = withContext(Dispatchers.IO) {
        mutex.withLock {
            val ctxId = ensureContextLoaded(modelFile, mmprojFile)
            val instruction = if (mode == "text") OCR_PROMPT else DESCRIBE_PROMPT

            // Formato nativo verificado de SmolVLM2 / Idefics3 con marcador <__media__>
            val prompt = "<|im_start|>User:<__media__>$instruction<end_of_utterance>\nAssistant:"

            val imgUri = Uri.fromFile(imageFile)
            val imgPfd = context.contentResolver.openFileDescriptor(imgUri, "r")
                ?: throw IllegalStateException("IMAGE_FD_OPEN_FAILED")
            val imgFd = imgPfd.detachFd()

            val tokenBuffer = StringBuilder()
            activeTokenCollector = { token ->
                tokenBuffer.append(token)
            }

            try {
                val prevTokens = llama.launchCompletion(
                    id = ctxId,
                    params = mapOf(
                        "prompt" to prompt,
                        "image_fds" to listOf(imgFd),
                        "n_predict" to 72,
                        "temperature" to 0.2,
                        "top_k" to 40,
                        "top_p" to 0.9,
                        "stop" to listOf("<end_of_utterance>", "<|im_end|>", "<|endoftext|>", "<eos>"),
                        "emit_partial_completion" to true
                    )
                )

                val rawText = (prevTokens?.get("text") as? String)
                    ?.takeIf { it.isNotBlank() }
                    ?: tokenBuffer.toString()

                return@withContext sanitizeModelOutput(rawText)
            } finally {
                activeTokenCollector = null
                // JNI doCompletion cierra explícitamente imgFd en C++; cerrarlo aquí causaría fdsan SIGABRT
                // Liberar contexto tras cada captura de 1 sola ronda para mantener RAM baja
                releaseLocked()
            }
        }
    }

    private fun sanitizeModelOutput(raw: String): String {
        return raw
            .replace("<end_of_utterance>", "")
            .replace("<|im_end|>", "")
            .replace("<|im_start|>", "")
            .replace("<|endoftext|>", "")
            .replace("<end_of_turn>", "")
            .replace("<start_of_turn>", "")
            .replace("<eos>", "")
            .replace("**", "")
            .replace("*", "")
            .replace(Regex("<think>.*?</think>", RegexOption.DOT_MATCHES_ALL), "")
            .replace(Regex("<\\|thought\\|>.*?<\\|/thought\\|>", RegexOption.DOT_MATCHES_ALL), "")
            .replace(Regex("<\\|channel>thought.*?<channel\\|>", RegexOption.DOT_MATCHES_ALL), "")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    private fun releaseLocked() {
        activeContextId?.let { id ->
            try {
                llama.releaseContext(id)
            } catch (_: Exception) {}
        }
        activeContextId = null
        loadedModelPath = null
        loadedMmprojPath = null
    }

    suspend fun release() = withContext(Dispatchers.IO) {
        mutex.withLock {
            releaseLocked()
        }
    }
}

