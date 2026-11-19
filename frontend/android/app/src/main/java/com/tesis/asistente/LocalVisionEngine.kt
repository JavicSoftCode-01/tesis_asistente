package com.tesis.asistente

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Rect
import com.google.mlkit.common.model.LocalModel
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.label.ImageLabel
import com.google.mlkit.vision.label.ImageLabeling
import com.google.mlkit.vision.label.custom.CustomImageLabelerOptions
import com.google.mlkit.vision.label.defaults.ImageLabelerOptions
import com.google.mlkit.vision.objects.DetectedObject
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlin.math.max
import kotlin.math.min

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
                .setConfidenceThreshold(0.60f)
                .build()
        )
    }

    private val customLabeler by lazy {
        val localModel = LocalModel.Builder()
            .setAssetFilePath("models/efficientnet_lite2.tflite")
            .build()
        val options = CustomImageLabelerOptions.Builder(localModel)
            .setConfidenceThreshold(0.42f)
            .setMaxResultCount(3)
            .build()
        ImageLabeling.getClient(options)
    }

    private val yoloEngine by lazy { YoloOnnxEngine(context) }

    private val objectDetector by lazy {
        ObjectDetection.getClient(
            ObjectDetectorOptions.Builder()
                .setDetectorMode(ObjectDetectorOptions.SINGLE_IMAGE_MODE)
                .enableMultipleObjects()
                .enableClassification()
                .build()
        )
    }

    private data class FusedLabel(
        val concept: String,
        val score: Float,
        val agreedByBoth: Boolean
    )

    private data class DetectedRegionResult(
        val concept: String,
        val score: Float,
        val isComplete: Boolean,
        val spatialHint: String,
        val areaRatio: Float
    )

    suspend fun analyzeBitmap(bitmap: Bitmap, mode: String): String = withContext(Dispatchers.Default) {
        if (mode == "text") {
            return@withContext runOcr(InputImage.fromBitmap(bitmap, 0))
        }
        return@withContext runDualObjectDescription(bitmap)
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

    private suspend fun runDualObjectDescription(bitmap: Bitmap): String =
        withContext(Dispatchers.Default) {
            // 1. Pipeline principal segmentado: YOLOv8l-seg (80 COCO + máscaras) + YOLOv8m-oiv7 (601 clases)
            val segDeferred = async {
                runCatching { yoloEngine.detectCocoSeg(bitmap) }.getOrDefault(emptyList())
            }
            val oiv7Deferred = async {
                runCatching { yoloEngine.detectOiv7(bitmap) }.getOrDefault(emptyList())
            }

            val segDetections = segDeferred.await()
            val oiv7Detections = oiv7Deferred.await()
            val yoloFused = fuseYoloDetections(segDetections, oiv7Detections, bitmap.width)

            if (yoloFused.isNotEmpty()) {
                return@withContext formatPrimaryAndOptionalSecondary(yoloFused)
            }

            // 2. Respaldo si YOLO no encontró cajas (ej. toma macro de textura o pared)
            val fullImage = InputImage.fromBitmap(bitmap, 0)
            val detectedObjects = runCatching { objectDetector.process(fullImage).await() }
                .getOrDefault(emptyList())

            val frameArea = (bitmap.width * bitmap.height).toFloat().coerceAtLeast(1f)
            val candidateBoxes = detectedObjects
                .filter { obj ->
                    val box = obj.boundingBox
                    val areaRatio = (box.width().toFloat() * box.height().toFloat()) / frameArea
                    areaRatio >= 0.04f && box.width() >= 32 && box.height() >= 32
                }
                .sortedByDescending { obj ->
                    val complete = isBoxCompleteInFrame(obj.boundingBox, bitmap.width, bitmap.height)
                    val area = obj.boundingBox.width().toFloat() * obj.boundingBox.height().toFloat()
                    (if (complete) 10f else 0f) + (area / frameArea)
                }
                .take(3)

            if (candidateBoxes.isNotEmpty()) {
                val regionResults = mutableListOf<DetectedRegionResult>()
                for (obj in candidateBoxes) {
                    val box = obj.boundingBox
                    val complete = isBoxCompleteInFrame(box, bitmap.width, bitmap.height)
                    val areaRatio = (box.width().toFloat() * box.height().toFloat()) / frameArea
                    val spatialHint = computeSpatialHint(box, bitmap.width)
                    val cropped = safeCropBitmap(bitmap, box)
                    val topLabel = try {
                        classifyCropWithFusion(cropped, obj)
                    } finally {
                        if (cropped !== bitmap && !cropped.isRecycled) {
                            cropped.recycle()
                        }
                    }
                    if (topLabel != null) {
                        regionResults.add(
                            DetectedRegionResult(
                                concept = topLabel.concept,
                                score = topLabel.score,
                                isComplete = complete,
                                spatialHint = spatialHint,
                                areaRatio = areaRatio
                            )
                        )
                    }
                }

                if (regionResults.isNotEmpty()) {
                    val ordered = regionResults.sortedWith(
                        compareByDescending<DetectedRegionResult> { it.isComplete }
                            .thenByDescending { it.score }
                            .thenByDescending { it.areaRatio }
                    )
                    val primary = ordered.first()
                    val suppressed = SpanishVisionDictionary.suppressedBy(primary.concept)

                    // Segundo objeto (incluso parcialmente visible ~80%) solo si está muy seguro (>= 0.68) y no es sinónimo
                    val secondary = ordered.drop(1).firstOrNull { cand ->
                        cand.concept != primary.concept &&
                            !suppressed.contains(cand.concept) &&
                            !SpanishVisionDictionary.suppressedBy(cand.concept).contains(primary.concept) &&
                            cand.score >= 0.68f
                    }

                    return@withContext if (secondary != null) {
                        "${primary.spatialHint} se observa: ${primary.concept}, y también ${secondary.concept}."
                    } else {
                        "${primary.spatialHint} se observa: ${primary.concept}."
                    }
                }
            }

            // Fallback a cuadro completo si no hubo cajas delimitadoras claras (ej. toma muy cercana)
            val fullFused = classifyImageWithFusion(fullImage, emptyList())
            val best = fullFused.firstOrNull()
                ?: return@withContext "No se pudo identificar el objeto con claridad. Acerca un poco más la cámara."

            return@withContext "Frente a la cámara se observa: ${best.concept}."
        }

    private fun isBoxCompleteInFrame(box: Rect, imgW: Int, imgH: Int): Boolean {
        val marginX = (imgW * 0.03f).toInt().coerceAtLeast(4)
        val marginY = (imgH * 0.03f).toInt().coerceAtLeast(4)
        return box.left > marginX &&
            box.top > marginY &&
            box.right < (imgW - marginX) &&
            box.bottom < (imgH - marginY)
    }

    private fun computeSpatialHint(box: Rect, imgW: Int): String {
        val centerX = box.exactCenterX()
        return when {
            centerX < imgW * 0.35f -> "A la izquierda"
            centerX > imgW * 0.65f -> "A la derecha"
            else -> "Al frente"
        }
    }

    private fun safeCropBitmap(source: Bitmap, box: Rect): Bitmap {
        val padX = (box.width() * 0.08f).toInt()
        val padY = (box.height() * 0.08f).toInt()
        val left = max(0, box.left - padX)
        val top = max(0, box.top - padY)
        val right = min(source.width, box.right + padX)
        val bottom = min(source.height, box.bottom + padY)
        val w = right - left
        val h = bottom - top
        if (w < 32 || h < 32) return source
        return Bitmap.createBitmap(source, left, top, w, h)
    }

    private suspend fun classifyCropWithFusion(crop: Bitmap, obj: DetectedObject): FusedLabel? {
        val input = InputImage.fromBitmap(crop, 0)
        return classifyImageWithFusion(input, obj.labels).firstOrNull()
    }

    private suspend fun classifyImageWithFusion(
        image: InputImage,
        detectorLabels: List<DetectedObject.Label>
    ): List<FusedLabel> = withContext(Dispatchers.Default) {
        val generalDeferred = async {
            runCatching { generalLabeler.process(image).await() }.getOrDefault(emptyList())
        }
        val customDeferred = async {
            runCatching { customLabeler.process(image).await() }.getOrDefault(emptyList())
        }

        val generalLabels = generalDeferred.await()
        val customLabels = customDeferred.await()

        val mlkitBest = mutableMapOf<String, Float>()
        for (lbl: ImageLabel in generalLabels) {
            if (SpanishVisionDictionary.isTooGeneric(lbl.text)) continue
            val concept = SpanishVisionDictionary.translate(lbl.text)
            mlkitBest[concept] = max(mlkitBest[concept] ?: 0f, lbl.confidence)
        }

        val effnetBest = mutableMapOf<String, Float>()
        for (lbl: ImageLabel in customLabels) {
            if (SpanishVisionDictionary.isTooGeneric(lbl.text)) continue
            val concept = SpanishVisionDictionary.translate(lbl.text)
            effnetBest[concept] = max(effnetBest[concept] ?: 0f, lbl.confidence)
        }

        val allConcepts = (mlkitBest.keys + effnetBest.keys).toSet()
        val fused = allConcepts.map { concept ->
            val pMlkit = mlkitBest[concept] ?: 0f
            val pEffnet = effnetBest[concept] ?: 0f
            val agreed = pMlkit > 0f && pEffnet > 0f
            val score = (0.55f * pMlkit) + (0.45f * pEffnet) + (if (agreed) 0.25f else 0f)
            FusedLabel(concept = concept, score = score, agreedByBoth = agreed)
        }.sortedByDescending { it.score }

        if (fused.isNotEmpty()) {
            return@withContext fused
        }

        // Fallback mínimo a categoría gruesa del ObjectDetector
        return@withContext detectorLabels
            .filter { !SpanishVisionDictionary.isTooGeneric(it.text) && it.confidence >= 0.50f }
            .map {
                FusedLabel(
                    concept = SpanishVisionDictionary.translate(it.text),
                    score = it.confidence * 0.65f,
                    agreedByBoth = false
                )
            }
            .sortedByDescending { it.score }
    }

    private fun fuseYoloDetections(
        segDetections: List<YoloOnnxEngine.YoloDetection>,
        oiv7Detections: List<YoloOnnxEngine.YoloDetection>,
        imgW: Int
    ): List<DetectedRegionResult> {
        val merged = mutableListOf<DetectedRegionResult>()
        val segUsedBoxes = mutableListOf<YoloOnnxEngine.YoloDetection>()

        for (seg in segDetections) {
            if (SpanishVisionDictionary.isTooGeneric(seg.rawLabel)) continue
            val segConcept = SpanishVisionDictionary.translate(seg.rawLabel)
            var bestScore = seg.confidence
            var chosenConcept = segConcept

            // Verificar si YOLOv8m-oiv7 coincide sobre la misma caja (IoU >= 0.45)
            val matchingOiv = oiv7Detections
                .filter { !SpanishVisionDictionary.isTooGeneric(it.rawLabel) && yoloEngine.computeIoU(seg.box, it.box) >= 0.45f }
                .maxByOrNull { it.confidence }

            if (matchingOiv != null) {
                val oivConcept = SpanishVisionDictionary.translate(matchingOiv.rawLabel)
                if (oivConcept == segConcept) {
                    bestScore = (seg.confidence + 0.15f).coerceAtMost(0.99f)
                } else if (
                    oivConcept != "vajilla" &&
                    !SpanishVisionDictionary.suppressedBy(segConcept).contains(oivConcept) &&
                    matchingOiv.confidence > seg.confidence + 0.22f
                ) {
                    chosenConcept = oivConcept
                    bestScore = matchingOiv.confidence
                }
            }

            segUsedBoxes.add(seg)
            merged.add(
                DetectedRegionResult(
                    concept = chosenConcept,
                    score = bestScore,
                    isComplete = seg.isComplete,
                    spatialHint = computeSpatialHintF(seg.box.centerX(), imgW),
                    areaRatio = seg.areaRatio
                )
            )
        }

        // Agregar detecciones independientes de YOLOv8m-oiv7 (puerta, ventana, aire acondicionado, plato, cuadro, etc.)
        for (oiv in oiv7Detections) {
            if (SpanishVisionDictionary.isTooGeneric(oiv.rawLabel)) continue
            val overlapsCoco = segUsedBoxes.any { yoloEngine.computeIoU(it.box, oiv.box) >= 0.45f }
            if (overlapsCoco) continue

            merged.add(
                DetectedRegionResult(
                    concept = SpanishVisionDictionary.translate(oiv.rawLabel),
                    score = oiv.confidence,
                    isComplete = oiv.isComplete,
                    spatialHint = computeSpatialHintF(oiv.box.centerX(), imgW),
                    areaRatio = oiv.areaRatio
                )
            )
        }

        return merged
    }

    private fun formatPrimaryAndOptionalSecondary(results: List<DetectedRegionResult>): String {
        val ordered = results.sortedWith(
            compareByDescending<DetectedRegionResult> { it.isComplete }
                .thenByDescending { it.score }
                .thenByDescending { it.areaRatio }
        )
        val primary = ordered.first()
        val suppressed = SpanishVisionDictionary.suppressedBy(primary.concept)

        val secondary = ordered.drop(1).firstOrNull { cand ->
            cand.concept != primary.concept &&
                !suppressed.contains(cand.concept) &&
                !SpanishVisionDictionary.suppressedBy(cand.concept).contains(primary.concept) &&
                cand.score >= 0.65f
        }

        return if (secondary != null) {
            "${primary.spatialHint} se observa: ${primary.concept}, y también ${secondary.concept}."
        } else {
            "${primary.spatialHint} se observa: ${primary.concept}."
        }
    }

    private fun computeSpatialHintF(centerX: Float, imgW: Int): String {
        return when {
            centerX < imgW * 0.35f -> "A la izquierda"
            centerX > imgW * 0.65f -> "A la derecha"
            else -> "Al frente"
        }
    }

    fun release() {
        try { textRecognizer.close() } catch (_: Exception) {}
        try { generalLabeler.close() } catch (_: Exception) {}
        try { customLabeler.close() } catch (_: Exception) {}
        try { objectDetector.close() } catch (_: Exception) {}
        try { yoloEngine.release() } catch (_: Exception) {}
    }
}
