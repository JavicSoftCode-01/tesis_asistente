package com.tesis.asistente

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.RectF
import java.io.File
import java.nio.FloatBuffer
import java.util.Collections
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min

/**
 * Motor dual YOLOv8 en ONNX Runtime Android (FP16):
 * 1) YOLOv8l-seg (80 clases COCO + máscaras de segmentación por píxel 160x160)
 * 2) YOLOv8m-oiv7 (601 clases cotidianas Open Images V7 con cajas delimitadoras)
 */
class YoloOnnxEngine(private val context: Context) {

    data class YoloDetection(
        val rawLabel: String,
        val confidence: Float,
        val box: RectF,
        val isComplete: Boolean,
        val areaRatio: Float,
        val source: String // "yolov8l-seg" | "yolov8m-oiv7"
    )

    private data class LetterboxInfo(
        val buffer: FloatBuffer,
        val scale: Float,
        val padX: Float,
        val padY: Float,
        val origW: Int,
        val origH: Int
    )

    private val env: OrtEnvironment by lazy { OrtEnvironment.getEnvironment() }

    private val segLabels: List<String> by lazy { loadLabels("models/yolov8l_seg_labels.txt") }
    private val oiv7Labels: List<String> by lazy { loadLabels("models/yolov8m_oiv7_labels.txt") }

    private val segSession: OrtSession by lazy { createSessionFromAsset("models/yolov8l_seg.onnx") }
    private val oiv7Session: OrtSession by lazy { createSessionFromAsset("models/yolov8m_oiv7.onnx") }

    companion object {
        private const val INPUT_SIZE = 640
        private const val PROTO_SIZE = 160
        private const val MASK_DIM = 32
        private const val NUM_ANCHORS = 8400
        private const val SEG_CONF_THRESHOLD = 0.40f
        private const val OIV7_CONF_THRESHOLD = 0.34f
        private const val NMS_IOU_THRESHOLD = 0.45f
    }

    private fun loadLabels(assetPath: String): List<String> {
        return context.assets.open(assetPath).bufferedReader().useLines { lines ->
            lines.map { it.trim() }.filter { it.isNotEmpty() }.toList()
        }
    }

    private fun createSessionFromAsset(assetPath: String): OrtSession {
        val cacheDir = File(context.noBackupFilesDir, "onnx_models").apply { mkdirs() }
        val fileName = assetPath.substringAfterLast('/')
        val outFile = File(cacheDir, fileName)
        val expectedSize = runCatching {
            context.assets.openFd(assetPath).use { it.length }
        }.getOrDefault(-1L)

        if (!outFile.exists() || (expectedSize > 0L && outFile.length() != expectedSize)) {
            context.assets.open(assetPath).use { input ->
                outFile.outputStream().use { output ->
                    input.copyTo(output, bufferSize = 65536)
                }
            }
        }

        val opts = OrtSession.SessionOptions().apply {
            setIntraOpNumThreads(4)
            setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
        }
        return env.createSession(outFile.absolutePath, opts)
    }

    fun detectCocoSeg(bitmap: Bitmap): List<YoloDetection> {
        val lb = preprocessLetterbox(bitmap)
        val shape = longArrayOf(1L, 3L, INPUT_SIZE.toLong(), INPUT_SIZE.toLong())
        val inputName = segSession.inputNames.first()

        OnnxTensor.createTensor(env, lb.buffer, shape).use { tensor ->
            segSession.run(Collections.singletonMap(inputName, tensor)).use { results ->
                val out0Tensor = results[0] as OnnxTensor
                val out1Tensor = results[1] as OnnxTensor
                val out0 = out0Tensor.floatBuffer
                val proto = out1Tensor.floatBuffer
                return decodeSegOutputs(out0, proto, lb)
            }
        }
    }

    fun detectOiv7(bitmap: Bitmap): List<YoloDetection> {
        val lb = preprocessLetterbox(bitmap)
        val shape = longArrayOf(1L, 3L, INPUT_SIZE.toLong(), INPUT_SIZE.toLong())
        val inputName = oiv7Session.inputNames.first()

        OnnxTensor.createTensor(env, lb.buffer, shape).use { tensor ->
            oiv7Session.run(Collections.singletonMap(inputName, tensor)).use { results ->
                val out0Tensor = results[0] as OnnxTensor
                return decodeBoxOutputs(out0Tensor.floatBuffer, lb, oiv7Labels, OIV7_CONF_THRESHOLD, "yolov8m-oiv7")
            }
        }
    }

    private fun preprocessLetterbox(bitmap: Bitmap): LetterboxInfo {
        val origW = bitmap.width
        val origH = bitmap.height
        val scale = min(INPUT_SIZE.toFloat() / origW.toFloat(), INPUT_SIZE.toFloat() / origH.toFloat())
        val newW = (origW * scale).toInt().coerceAtLeast(1)
        val newH = (origH * scale).toInt().coerceAtLeast(1)
        val padX = (INPUT_SIZE - newW) / 2f
        val padY = (INPUT_SIZE - newH) / 2f

        val resized = Bitmap.createScaledBitmap(bitmap, newW, newH, true)
        val canvasBitmap = Bitmap.createBitmap(INPUT_SIZE, INPUT_SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(canvasBitmap)
        canvas.drawColor(Color.rgb(114, 114, 114))
        canvas.drawBitmap(resized, padX, padY, null)
        if (resized !== bitmap && !resized.isRecycled) {
            resized.recycle()
        }

        val pixels = IntArray(INPUT_SIZE * INPUT_SIZE)
        canvasBitmap.getPixels(pixels, 0, INPUT_SIZE, 0, 0, INPUT_SIZE, INPUT_SIZE)
        canvasBitmap.recycle()

        val planeSize = INPUT_SIZE * INPUT_SIZE
        val buffer = FloatBuffer.allocate(3 * planeSize)
        val inv255 = 1f / 255f
        for (i in 0 until planeSize) {
            val px = pixels[i]
            buffer.put(i, ((px shr 16) and 0xFF) * inv255)
            buffer.put(planeSize + i, ((px shr 8) and 0xFF) * inv255)
            buffer.put(2 * planeSize + i, (px and 0xFF) * inv255)
        }
        buffer.rewind()

        return LetterboxInfo(
            buffer = buffer,
            scale = scale,
            padX = padX,
            padY = padY,
            origW = origW,
            origH = origH
        )
    }

    private data class RawSegCandidate(
        val classIdx: Int,
        val confidence: Float,
        val lbBox: RectF,
        val origBox: RectF,
        val maskCoeffs: FloatArray
    )

    private fun decodeSegOutputs(
        out0: FloatBuffer,
        proto: FloatBuffer,
        lb: LetterboxInfo
    ): List<YoloDetection> {
        val numClasses = segLabels.size
        val candidates = mutableListOf<RawSegCandidate>()

        for (anchor in 0 until NUM_ANCHORS) {
            var bestClass = -1
            var bestScore = SEG_CONF_THRESHOLD
            for (c in 0 until numClasses) {
                val score = out0.get((4 + c) * NUM_ANCHORS + anchor)
                if (score > bestScore) {
                    bestScore = score
                    bestClass = c
                }
            }
            if (bestClass < 0) continue

            val cx = out0.get(anchor)
            val cy = out0.get(NUM_ANCHORS + anchor)
            val w = out0.get(2 * NUM_ANCHORS + anchor)
            val h = out0.get(3 * NUM_ANCHORS + anchor)

            val lbBox = RectF(cx - w / 2f, cy - h / 2f, cx + w / 2f, cy + h / 2f)
            val origBox = toOriginalBox(lbBox, lb)
            if (origBox.width() < 16f || origBox.height() < 16f) continue

            val coeffs = FloatArray(MASK_DIM)
            val coeffBase = 4 + numClasses
            for (k in 0 until MASK_DIM) {
                coeffs[k] = out0.get((coeffBase + k) * NUM_ANCHORS + anchor)
            }
            candidates.add(RawSegCandidate(bestClass, bestScore, lbBox, origBox, coeffs))
        }

        val kept = applyNmsSeg(candidates)
        val frameArea = (lb.origW * lb.origH).toFloat().coerceAtLeast(1f)

        return kept.map { cand ->
            val (maskAreaRatio, maskComplete) = evaluateSegmentationMask(cand.lbBox, cand.maskCoeffs, proto, lb)
            val boxAreaRatio = (cand.origBox.width() * cand.origBox.height()) / frameArea
            val finalAreaRatio = if (maskAreaRatio > 0.005f) maskAreaRatio else boxAreaRatio
            YoloDetection(
                rawLabel = segLabels[cand.classIdx],
                confidence = cand.confidence,
                box = cand.origBox,
                isComplete = maskComplete,
                areaRatio = finalAreaRatio,
                source = "yolov8l-seg"
            )
        }
    }

    private fun evaluateSegmentationMask(
        lbBox: RectF,
        coeffs: FloatArray,
        proto: FloatBuffer,
        lb: LetterboxInfo
    ): Pair<Float, Boolean> {
        val scaleToProto = PROTO_SIZE.toFloat() / INPUT_SIZE.toFloat()
        val px1 = max(0, (lbBox.left * scaleToProto).toInt())
        val py1 = max(0, (lbBox.top * scaleToProto).toInt())
        val px2 = min(PROTO_SIZE - 1, (lbBox.right * scaleToProto).toInt())
        val py2 = min(PROTO_SIZE - 1, (lbBox.bottom * scaleToProto).toInt())

        if (px2 <= px1 || py2 <= py1) {
            return 0f to isBoxComplete(toOriginalBox(lbBox, lb), lb.origW, lb.origH)
        }

        val validLeft = (lb.padX * scaleToProto)
        val validTop = (lb.padY * scaleToProto)
        val validRight = ((INPUT_SIZE - lb.padX) * scaleToProto)
        val validBottom = ((INPUT_SIZE - lb.padY) * scaleToProto)
        val margin = 3f // ~2% del tamaño proto 160x160

        val protoPlane = PROTO_SIZE * PROTO_SIZE
        var activePixels = 0
        var touchesBorder = false

        for (y in py1..py2) {
            val rowOffset = y * PROTO_SIZE
            for (x in px1..px2) {
                var sum = 0f
                for (k in 0 until MASK_DIM) {
                    sum += coeffs[k] * proto.get(k * protoPlane + rowOffset + x)
                }
                val prob = 1f / (1f + exp(-sum))
                if (prob > 0.5f) {
                    activePixels++
                    if (x <= validLeft + margin ||
                        y <= validTop + margin ||
                        x >= validRight - margin ||
                        y >= validBottom - margin
                    ) {
                        touchesBorder = true
                    }
                }
            }
        }

        val validArea = ((validRight - validLeft) * (validBottom - validTop)).coerceAtLeast(1f)
        val areaRatio = activePixels.toFloat() / validArea
        val complete = if (activePixels > 10) !touchesBorder else isBoxComplete(toOriginalBox(lbBox, lb), lb.origW, lb.origH)
        return areaRatio to complete
    }

    private fun decodeBoxOutputs(
        out0: FloatBuffer,
        lb: LetterboxInfo,
        labels: List<String>,
        threshold: Float,
        sourceName: String
    ): List<YoloDetection> {
        val numClasses = labels.size
        val raw = mutableListOf<YoloDetection>()
        val frameArea = (lb.origW * lb.origH).toFloat().coerceAtLeast(1f)

        for (anchor in 0 until NUM_ANCHORS) {
            var bestClass = -1
            var bestScore = threshold
            for (c in 0 until numClasses) {
                val score = out0.get((4 + c) * NUM_ANCHORS + anchor)
                if (score > bestScore) {
                    bestScore = score
                    bestClass = c
                }
            }
            if (bestClass < 0) continue

            val cx = out0.get(anchor)
            val cy = out0.get(NUM_ANCHORS + anchor)
            val w = out0.get(2 * NUM_ANCHORS + anchor)
            val h = out0.get(3 * NUM_ANCHORS + anchor)

            val origBox = toOriginalBox(RectF(cx - w / 2f, cy - h / 2f, cx + w / 2f, cy + h / 2f), lb)
            if (origBox.width() < 16f || origBox.height() < 16f) continue

            val areaRatio = (origBox.width() * origBox.height()) / frameArea
            raw.add(
                YoloDetection(
                    rawLabel = labels[bestClass],
                    confidence = bestScore,
                    box = origBox,
                    isComplete = isBoxComplete(origBox, lb.origW, lb.origH),
                    areaRatio = areaRatio,
                    source = sourceName
                )
            )
        }

        return applyNmsBox(raw)
    }

    private fun toOriginalBox(lbBox: RectF, lb: LetterboxInfo): RectF {
        val x1 = ((lbBox.left - lb.padX) / lb.scale).coerceIn(0f, lb.origW.toFloat())
        val y1 = ((lbBox.top - lb.padY) / lb.scale).coerceIn(0f, lb.origH.toFloat())
        val x2 = ((lbBox.right - lb.padX) / lb.scale).coerceIn(0f, lb.origW.toFloat())
        val y2 = ((lbBox.bottom - lb.padY) / lb.scale).coerceIn(0f, lb.origH.toFloat())
        return RectF(x1, y1, max(x1, x2), max(y1, y2))
    }

    private fun isBoxComplete(box: RectF, imgW: Int, imgH: Int): Boolean {
        val marginX = imgW * 0.03f
        val marginY = imgH * 0.03f
        return box.left > marginX &&
            box.top > marginY &&
            box.right < (imgW - marginX) &&
            box.bottom < (imgH - marginY)
    }

    private fun applyNmsSeg(items: List<RawSegCandidate>): List<RawSegCandidate> {
        val sorted = items.sortedByDescending { it.confidence }
        val kept = mutableListOf<RawSegCandidate>()
        for (cand in sorted) {
            val overlaps = kept.any { computeIoU(it.origBox, cand.origBox) > NMS_IOU_THRESHOLD }
            if (!overlaps) kept.add(cand)
            if (kept.size >= 10) break
        }
        return kept
    }

    private fun applyNmsBox(items: List<YoloDetection>): List<YoloDetection> {
        val sorted = items.sortedByDescending { it.confidence }
        val kept = mutableListOf<YoloDetection>()
        for (cand in sorted) {
            val overlaps = kept.any { computeIoU(it.box, cand.box) > NMS_IOU_THRESHOLD }
            if (!overlaps) kept.add(cand)
            if (kept.size >= 10) break
        }
        return kept
    }

    fun computeIoU(a: RectF, b: RectF): Float {
        val interLeft = max(a.left, b.left)
        val interTop = max(a.top, b.top)
        val interRight = min(a.right, b.right)
        val interBottom = min(a.bottom, b.bottom)
        val interW = max(0f, interRight - interLeft)
        val interH = max(0f, interBottom - interTop)
        val interArea = interW * interH
        if (interArea <= 0f) return 0f
        val unionArea = (a.width() * a.height()) + (b.width() * b.height()) - interArea
        return if (unionArea > 0f) interArea / unionArea else 0f
    }

    fun release() {
        try { segSession.close() } catch (_: Exception) {}
        try { oiv7Session.close() } catch (_: Exception) {}
    }
}
