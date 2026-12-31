// Download the official, checksum-pinned models at build time only.
// The browser never contacts the model repository or a CDN.
import { mkdir, copyFile, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const out = 'public/paddle-ocr-v1';
const base =
  'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/';
const downloads = [
  [
    'PP-OCRv5_mobile_det_onnx_infer.tar',
    '781056046c9ed77a15c94681605db6a0f62317c2e9cce6931c71da2478d4bc30',
  ],
  [
    'latin_PP-OCRv5_mobile_rec_onnx_infer.tar',
    '0fd8634124d871d25492311da077517ba3b4277ea67a0dec9e46ce537978c7cb',
  ],
  [
    'ONNX-Runtime-ThirdPartyNotices.txt',
    '0e07b95f3a8d6230037707c5c4a2b554d12c4cb67369669ac255635528ffcee2',
    'https://raw.githubusercontent.com/microsoft/onnxruntime/v1.24.3/ThirdPartyNotices.txt',
  ],
];
export async function preparePaddleAssets() {
  await mkdir(out, { recursive: true });
  // PaddleOCR.js 0.4.2 embeds ONNX Runtime 1.24.3 (JSEP build).
  const worker = await readFile(
    'node_modules/@paddleocr/paddleocr-js/dist/assets/worker-entry-C9UNuyOJ.js',
    'utf8'
  );
  await writeFile(out + '/worker.js', worker.replace(/\n\/\/# sourceMappingURL=.*$/m, ''));
  for (const f of ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'])
    await copyFile('node_modules/onnxruntime-web/dist/' + f, out + '/' + f);
  await copyFile('node_modules/@techstark/opencv-js/LICENSE', out + '/Apache-2.0-LICENSE.txt');
  await copyFile('node_modules/js-yaml/LICENSE', out + '/js-yaml-LICENSE.txt');
  await copyFile(
    'scripts/ocr-licenses/ONNX-Runtime-LICENSE.txt',
    out + '/ONNX-Runtime-LICENSE.txt'
  );
  await copyFile('scripts/ocr-licenses/Boost-LICENSE.txt', out + '/Boost-LICENSE.txt');
  const verify = async (file, hash) => {
    try {
      return (
        createHash('sha256')
          .update(await readFile(file))
          .digest('hex') === hash
      );
    } catch {
      return false;
    }
  };
  await Promise.all(
    downloads.map(async ([name, hash, url = base + name]) => {
      const target = out + '/' + name;
      if (await verify(target, hash)) return;
      const temporary = target + '.download';
      try {
        await run('curl', [
          '--fail',
          '--silent',
          '--show-error',
          '--location',
          '--retry',
          '2',
          '--max-time',
          '120',
          '--output',
          temporary,
          url,
        ]);
        if (!(await verify(temporary, hash))) throw Error('Checksum incorrecto: ' + name);
        await rename(temporary, target);
      } finally {
        await rm(temporary, { force: true });
      }
    })
  );
  await writeFile(
    out + '/SOURCE.txt',
    'PaddleOCR.js 0.4.2 and PP-OCRv5 mobile detection / Latin recognition (Apache-2.0): https://github.com/PaddlePaddle/PaddleOCR\nONNX Runtime Web 1.24.3 (MIT): https://github.com/microsoft/onnxruntime\nOpenCV.js (Apache-2.0), js-yaml (MIT), Clipper (Boost-1.0); redistribution notices included.\nOfficial model archives: ' +
      base +
      '\n'
  );
}
