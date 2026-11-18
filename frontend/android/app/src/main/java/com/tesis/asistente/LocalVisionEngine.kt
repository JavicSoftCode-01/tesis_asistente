package com.tesis.asistente

import android.content.Context
import android.graphics.Bitmap
import com.google.mlkit.common.model.LocalModel
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.custom.CustomImageLabelerOptions
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

/**
 * Motor de Visión Local embebido en el APK (solo para Escáner Visual: Leer Texto y Describir Objeto).
 * - OCR: Google ML Kit Text Recognition v2 (bundled).
 * - Objetos (Doble clasificador + ubicación espacial):
 *   1) ML Kit Image Labeling (~400+ categorías cotidianas)
 *   2) EfficientNet-Lite2 TFLite (1,000 clases ImageNet con metadatos)
 *   3) ML Kit Object Detection (posición izquierda / centro / derecha)
 * Corre en <180ms offline sin descargas externas ni límite de 64-bit.
 */
class LocalVisionEngine(@Suppress("UNUSED_PARAMETER") context: Context) {

    private val textRecognizer by lazy {
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }

    private val generalLabeler by lazy {
        ImageLabeling.getClient(
            ImageLabelerOptions.Builder()
                .setConfidenceThreshold(0.55f)
                .build()
        )
    }

    private val customLabeler by lazy {
        val localModel = LocalModel.Builder()
            .setAssetFilePath("models/efficientnet_lite2.tflite")
            .build()
        val options = CustomImageLabelerOptions.Builder(localModel)
            .setConfidenceThreshold(0.26f)
            .setMaxResultCount(3)
            .build()
        ImageLabeling.getClient(options)
    }

    private val objectDetector by lazy {
        ObjectDetection.getClient(
            ObjectDetectorOptions.Builder()
                .setDetectorMode(ObjectDetectorOptions.SINGLE_IMAGE_MODE)
                .enableMultipleObjects()
                .enableClassification()
                .build()
        )
    }

    suspend fun analyzeBitmap(bitmap: Bitmap, mode: String): String = withContext(Dispatchers.Default) {
        val image = InputImage.fromBitmap(bitmap, 0)
        if (mode == "text") {
            return@withContext runOcr(image)
        }
        return@withContext runDualObjectDescription(image, bitmap.width)
    }

    private suspend fun runOcr(image: InputImage): String {
        val visionText = textRecognizer.process(image).await()
        val cleaned = visionText.text
            .replace(Regex("\\s+"), " ")
            .trim()

        if (cleaned.isEmpty()) {
            return "No se detectó ningún texto frente a la cámara."
        }
        return "El texto frente a ti dice: $cleaned"
    }

    private suspend fun runDualObjectDescription(image: InputImage, imageWidth: Int): String =
        withContext(Dispatchers.Default) {
            val generalDeferred = async {
                runCatching { generalLabeler.process(image).await() }.getOrDefault(emptyList())
            }
            val customDeferred = async {
                runCatching { customLabeler.process(image).await() }.getOrDefault(emptyList())
            }
            val objectsDeferred = async {
                runCatching { objectDetector.process(image).await() }.getOrDefault(emptyList())
            }

            val generalLabels = generalDeferred.await()
            val customLabels = customDeferred.await()
            val detectedObjects = objectsDeferred.await()

            // Posición espacial del objeto dominante detectado
            val spatialHint = detectedObjects.firstOrNull()?.let { obj ->
                val centerX = obj.boundingBox.exactCenterX()
                when {
                    centerX < imageWidth * 0.35f -> "A la izquierda"
                    centerX > imageWidth * 0.65f -> "A la derecha"
                    else -> "Al frente"
                }
            } ?: "Frente a la cámara"

            // Combinar y priorizar etiquetas específicas de ambos clasificadores (sin duplicados)
            val candidates = linkedSetOf<String>()

            // Primero el segundo clasificador fino (ImageNet-1000) si tiene buena confianza
            for (lbl in customLabels) {
                if (lbl.confidence >= 0.30f && !SpanishVisionDictionary.isTooGeneric(lbl.text)) {
                    candidates.add(SpanishVisionDictionary.translate(lbl.text))
                }
                if (candidates.size >= 2) break
            }

            // Reforzar con clasificador cotidiano ML Kit (~400+ categorías de interior/entorno)
            for (lbl in generalLabels) {
                if (!SpanishVisionDictionary.isTooGeneric(lbl.text)) {
                    candidates.add(SpanishVisionDictionary.translate(lbl.text))
                }
                if (candidates.size >= 3) break
            }

            // Fallback a categoría de ObjectDetector si ambos quedaron vacíos
            if (candidates.isEmpty()) {
                for (obj in detectedObjects) {
                    for (cat in obj.labels) {
                        if (!SpanishVisionDictionary.isTooGeneric(cat.text)) {
                            candidates.add(SpanishVisionDictionary.translate(cat.text))
                        }
                    }
                }
            }

            if (candidates.isEmpty()) {
                return@withContext "No se pudo identificar el objeto con claridad. Acerca un poco más la cámara."
            }

            val list = candidates.toList()
            val joined = when (list.size) {
                1 -> list[0]
                2 -> "${list[0]} y ${list[1]}"
                else -> "${list[0]}, ${list[1]} y ${list[2]}"
            }
            return@withContext "$spatialHint se observa: $joined."
        }

    fun release() {
        try { textRecognizer.close() } catch (_: Exception) {}
        try { generalLabeler.close() } catch (_: Exception) {}
        try { customLabeler.close() } catch (_: Exception) {}
        try { objectDetector.close() } catch (_: Exception) {}
    }
}
