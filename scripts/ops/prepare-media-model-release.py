#!/usr/bin/env python3
"""Install the browser models into a standalone release, verifying upstream bytes."""

import ast
import hashlib
import math
import pathlib
import struct
import subprocess
import sys
import tempfile
import zipfile

HUB = "https://huggingface.co"
MODELS = {
    "Xenova/speecht5_tts": (
        "1723781b8ce2d02f0400c8337be04ae8ee3d6d56",
        {
            "config.json": "0b47e6ea983aff5da32c3350f994b9e18990828e189403f552bf9bb10fb6e2c8",
            "tokenizer.json": "1381e2dfcd93595198d95641e3d39a949a2e4182b9861e4af4f48a7169eff630",
            "tokenizer_config.json": "08d5008bb9b6148708903afe05005e07de62c28e4ccbb6bdaa49aa8bfcd2f715",
            "generation_config.json": "514529d2e14e72ef46f694571b4eb4e4aeb5e5c8f19008b6d03d88dd67ea6eca",
            "onnx/encoder_model_quantized.onnx": "407375255d220d8ddf81e9a06d4100f80f870f8446e77d4f20951d2a4c08a156",
            "onnx/decoder_model_merged_quantized.onnx": "6afe602f82ecdb34a2db003f45ccc1419c77aaf0032c263b4f6a0f8bf5835798",
        },
    ),
    "Xenova/speecht5_hifigan": (
        "cf980c3610d7b7f20919960031066ef7905737bd",
        {
            "config.json": "ac281bbb65c617a3fe7c5c082c8106f5a35b14d236b6a12f99cbbb12e576ab96",
            "onnx/model.onnx": "26408d9b8b3e83e66a3ef614a5621b84cacdcabd81b3a6a2fa984eb788566e6c",
        },
    ),
    "onnx-community/opus-mt-zh-en": (
        "8e3032ebeebbacda779fe95efa64c03b962f83f3",
        {
            "config.json": "dd198d147095f9be040811bbd780ab7c77ae191a5d50cde990a4ac198a76f69b",
            "tokenizer.json": "b306d0301cf280bfd647d7067b5ade2a97b987e6d678df110703c002433643ff",
            "tokenizer_config.json": "a8149732ed12666d6d6cdcbeb80fec4766a35f3f624165fe872b2e79be9f7891",
            "generation_config.json": "d6ba7815bb008754e5bcddb2d41d4c57e9fcd9742ac40ba1570cbf3f0414102d",
            "onnx/encoder_model_quantized.onnx": "86b0dc5a1d5d8062583800654864aae1311fce2172bba80910d02020d3693577",
            "onnx/decoder_model_merged_quantized.onnx": "714881fafd326c8cb56bc6e3e542d1d106a5acf90e6abb71e20423ebf1b47875",
        },
    ),
    "Xenova/opus-mt-en-zh": (
        "046f55aec303cdee3e0318604406d4df20f1e8ea",
        {
            "config.json": "4727d1229a04f95bf6f39abf949d8080615433d99d6ebd85f81c09edd247d5fa",
            "tokenizer.json": "d0c7da27056e8f42adce9e76d8e792e5daa64e15f5acd2e7aabf0121877dd4c1",
            "tokenizer_config.json": "a914596e6bff113a8428d4793b586da87cd0b95697a0e72aba90cc1d95858481",
            "generation_config.json": "b743baabb7da4c1a2f19fe558bd6b4c0c7c3b0762fcb5ca7a48fe5a2c2219803",
            "onnx/encoder_model_quantized.onnx": "d3b7912bf6a9bd27e4c074c2df91d4ff3d5b4bc5f7f6c8d7cc9c805c98fbafee",
            "onnx/decoder_model_merged_quantized.onnx": "023be4f841f4c47cd65fffcbaa81c0d99d7f7e0138f7ba0e03fa220a4e688aff",
        },
    ),
}
VOICE_DATASET = (
    f"{HUB}/datasets/Matthijs/cmu-arctic-xvectors"
    "/resolve/5c1297a9eb6c91714ea77c0d4ac5aca9b6a952e5/spkrec-xvect.zip"
)
VOICE_ARCHIVE_SHA = "28ea1b685a49fedce92d1af7e68b22bf511a23432bc7a13d621a4deeee9fe9a1"
VOICE_ENTRY = "spkrec-xvect/cmu_us_slt_arctic-wav-arctic_a0506.npy"


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fetch_verified(url, destination, expected):
    if destination.is_file() and sha256(destination) == expected:
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        plain = pathlib.Path(temp) / "download"
        subprocess.run(
            ["curl", "--fail", "--silent", "--show-error", "--location",
             "--proto", "=https", "--proto-redir", "=https", "--retry", "3",
             "--connect-timeout", "15", "--max-time", "300",
             "--output", str(plain), url],
            check=True,
        )
        if sha256(plain) != expected:
            raise ValueError(f"Incorrect checksum for {url}")
        plain.replace(destination)


def voice_bytes(archive):
    with zipfile.ZipFile(archive) as bundle:
        selected = [item for item in bundle.infolist()
                    if pathlib.PurePosixPath(item.filename).name == pathlib.PurePosixPath(VOICE_ENTRY).name
                    and not item.filename.startswith("__MACOSX/")]
        if len(selected) != 1 or selected[0].file_size > 4096:
            raise ValueError("Unexpected voice entry")
        member = bundle.read(selected[0])
    if member[:8] != b"\x93NUMPY\x01\x00":
        raise ValueError("Unexpected voice file format")
    offset = 10 + int.from_bytes(member[8:10], "little")
    header = ast.literal_eval(member[10:offset].decode("ascii"))
    values = member[offset:]
    if header["descr"] != "<f4" or header["shape"] != (512,) or len(values) != 2048:
        raise ValueError("Unexpected voice embedding shape")
    if not all(math.isfinite(value) for value in struct.unpack("<512f", values)):
        raise ValueError("Non-finite voice embedding")
    return values


def install(public_dir):
    target = pathlib.Path(public_dir) / "models"
    for model, (revision, files) in MODELS.items():
        for name, checksum in files.items():
            fetch_verified(f"{HUB}/{model}/resolve/{revision}/{name}", target / model / name, checksum)
    with tempfile.TemporaryDirectory() as temp:
        archive = pathlib.Path(temp) / "voice.zip"
        fetch_verified(VOICE_DATASET, archive, VOICE_ARCHIVE_SHA)
        (target / "Xenova/speecht5_tts/speaker_embeddings.bin").write_bytes(voice_bytes(archive))
    (target / "lingxifield-local-media-models.txt").write_text(
        """SpeechT5 and HiFi-GAN: Microsoft Corporation, MIT. ONNX conversions by Xenova.
https://huggingface.co/microsoft/speecht5_tts
https://huggingface.co/microsoft/speecht5_hifigan
https://github.com/microsoft/SpeechT5/blob/main/LICENSE

Voice data: CMU ARCTIC X-Vectors by Matthijs Hollemans (MIT). One vector converted to raw float32 from NPY.
https://huggingface.co/datasets/Matthijs/cmu-arctic-xvectors

OPUS-MT Chinese to English: Helsinki-NLP, ONNX Community conversion, quantized.
https://huggingface.co/Helsinki-NLP/opus-mt-zh-en
https://huggingface.co/onnx-community/opus-mt-zh-en
https://creativecommons.org/licenses/by/4.0/

OPUS-MT English to Chinese: Helsinki-NLP, Apache-2.0. Quantized ONNX conversion by Xenova.
https://huggingface.co/Helsinki-NLP/opus-mt-en-zh
https://huggingface.co/Xenova/opus-mt-en-zh/tree/046f55aec303cdee3e0318604406d4df20f1e8ea
https://www.apache.org/licenses/LICENSE-2.0
""", encoding="utf-8")


if __name__ == "__main__":
    install(sys.argv[1])
