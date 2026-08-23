# MediaPipe FaceMesh assets

WebGazer.js's default face tracker (TFFacemesh) requires Google's MediaPipe
FaceMesh model/WASM files to be reachable at `/mediapipe/face_mesh/*`
relative to whatever page loaded it. Since our server is that page, the
files need to live locally and get served from that exact path — see the
`app.mount("/mediapipe/face_mesh", ...)` line in `backend/app.py`.

## What to put here

Populate `mediapipe_assets/face_mesh/` with the full contents of the
`@mediapipe/face_mesh` npm package's published files. Easiest way:

```bash
cd /tmp
npm pack @mediapipe/face_mesh
tar -xzf mediapipe-face_mesh-*.tgz
cp package/face_mesh*.{js,wasm,binarypb,data} ~/smart-learning-eye-tracker/mediapipe_assets/face_mesh/ 2>/dev/null
```

(`cp` with the brace pattern skips silently over any extension that isn't
present in the package — that's fine, only some of these exist.)

Or download the individual files WebGazer actually requests directly, e.g.
from `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/<filename>`:

- `face_mesh.binarypb`
- `face_mesh_solution_packed_assets.data`
- `face_mesh_solution_packed_assets_loader.js`
- `face_mesh_solution_simd_wasm_bin.js`
- `face_mesh_solution_simd_wasm_bin.wasm`
- `face_mesh_solution_wasm_bin.js`
- `face_mesh_solution_wasm_bin.wasm`

Grab all of them — which exact ones the browser requests depends on
whether it supports WASM SIMD, so there's no single minimal subset.

## Verifying it worked

```bash
curl -I http://127.0.0.1:8000/mediapipe/face_mesh/face_mesh.binarypb
```

Should return `200`, not `404`. Once that's true, click "Calibrate" in the
app — WebGazer should initialize without the "t is not a function" error.
