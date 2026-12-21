# 浏览器文字识别组件

本手册在浏览器内运行简体中文及英文文字识别，无需将图片发给识别服务。

- [RapidOCR](https://github.com/RapidAI/RapidOCR) 的 [rapidocr-onnxruntime 1.4.4](https://pypi.org/project/rapidocr-onnxruntime/1.4.4/) 所附 [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) PP-OCRv4 中文移动模型。det.onnx 和 rec.onnx 为原模型重命名，keys.txt 提取自识别模型内嵌字典。随附 Apache 2.0 许可见 rapid-license.txt 和 paddle-license.txt。
- [Microsoft ONNX Runtime Web 1.17.3](https://github.com/microsoft/onnxruntime/tree/v1.17.3) 的 ort.wasm.min.js 与 ort-wasm-simd.wasm。MIT 许可见 ort-license.txt。

