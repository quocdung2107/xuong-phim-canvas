/**
 * FFmpeg thật cho GĐ2 — chạy trong Electron main process (và test được bằng node).
 * Không giả lập: thiếu FFmpeg thì ném lỗi rõ ràng kèm hướng dẫn cài.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

const FFMPEG_INSTALL_HINT =
  'Chưa tìm thấy FFmpeg trên máy. Cài FFmpeg rồi mở lại app: ' +
  'Windows mở PowerShell gõ "winget install Gyan.FFmpeg", hoặc tải từ https://ffmpeg.org/download.html ' +
  'và thêm thư mục bin vào PATH. Kiểm tra bằng nút Môi trường trong app.';

function runProcess(cmd, args, onProgress) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let log = '';
    const onData = (buf) => {
      const text = buf.toString();
      log += text;
      if (onProgress) {
        for (const line of text.split(/\r?\n/)) {
          const t = line.trim();
          if (t.startsWith('frame=') || t.includes('time=')) onProgress(t);
        }
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve(log);
      else reject(new Error(`FFmpeg kết thúc với mã lỗi ${code}.\n${log.split('\n').slice(-12).join('\n')}`));
    });
  });
}

async function ensureFfmpeg() {
  try {
    await runProcess('ffmpeg', ['-version']);
  } catch (err) {
    if (err && err.code === 'ENOENT') throw new Error(FFMPEG_INSTALL_HINT);
    throw err;
  }
}

function safeName(name, fallback) {
  const cleaned = path.basename(String(name || '')).replace(/[^\w.\- ]+/g, '_').trim();
  return cleaned || fallback;
}

function extFromDataUrl(dataUrl, fallbackExt) {
  const m = /^data:([^;,]+)/.exec(dataUrl || '');
  const mime = m ? m[1] : '';
  const map = {
    'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif',
    'audio/mpeg': '.mp3', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/ogg': '.ogg',
    'video/mp4': '.mp4', 'video/webm': '.webm',
  };
  return map[mime] || fallbackExt;
}

/**
 * Biến một asset {name, path?, dataUrl?} thành file thật trong destDir.
 * Ưu tiên copy từ path trong dự án; không có thì ghi từ dataUrl.
 */
async function materializeAsset(projectDir, asset, destDir, fallbackBase) {
  await fs.mkdir(destDir, { recursive: true });
  if (asset.path) {
    const src = path.join(projectDir, asset.path);
    try {
      const dest = path.join(destDir, safeName(asset.path, fallbackBase));
      if (path.resolve(src) !== path.resolve(dest)) await fs.copyFile(src, dest);
      return dest;
    } catch {
      /* file theo path không còn -> thử dataUrl bên dưới */
    }
  }
  if (asset.dataUrl && asset.dataUrl.includes(',')) {
    if (asset.dataUrl.startsWith('data:image/svg')) {
      throw new Error(
        `Ảnh "${asset.name}" là SVG placeholder của dữ liệu mẫu — FFmpeg không dùng được. ` +
          'Hãy tải ảnh PNG/JPG thật (ví dụ bộ file mẫu test) vào Node Ảnh rồi chọn lại keyframe.',
      );
    }
    const ext = extFromDataUrl(asset.dataUrl, path.extname(asset.name || '') || '.bin');
    const base = safeName(asset.name || fallbackBase, fallbackBase).replace(/\.[^.]+$/, '');
    const dest = path.join(destDir, `${base}${ext}`);
    await fs.writeFile(dest, Buffer.from(asset.dataUrl.split(',')[1], 'base64'));
    return dest;
  }
  throw new Error(`Không tìm thấy file thật cho "${asset.name || fallbackBase}" (thiếu cả path lẫn dữ liệu).`);
}

async function probeDuration(file) {
  try {
    const log = await runProcess('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
    ]);
    const d = parseFloat(log.trim());
    return Number.isFinite(d) && d > 0 ? d : 10;
  } catch {
    return 10;
  }
}

async function probeHasAudio(file) {
  try {
    const log = await runProcess('ffprobe', [
      '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type',
      '-of', 'csv=p=0', file,
    ]);
    return log.includes('audio');
  } catch {
    return true; // không probe được thì giả định có audio như clip thường
  }
}

/**
 * Tạo clip 10 giây từ ảnh keyframe: zoompan dolly/zoom chậm 1280x720 25fps,
 * voice mẫu nối tuần tự làm audio (đệm im lặng tới hết 10 giây).
 * Ghi vào <dự án>/assets/output/<outputName>.
 */
async function createKeyframeClip(projectDir, req, onProgress) {
  await ensureFfmpeg();
  const duration = req.durationSec && req.durationSec > 0 ? req.durationSec : 10;
  const fps = 25;
  const frames = Math.round(duration * fps);
  const outDir = path.join(projectDir, 'assets', 'output');
  const tmpDir = path.join(outDir, `.tmp-keyframe-${Date.now()}`);
  await fs.mkdir(tmpDir, { recursive: true });
  try {
    const imageFile = await materializeAsset(projectDir, req.image, tmpDir, 'keyframe.png');
    const voiceFiles = [];
    for (let i = 0; i < (req.voices || []).length; i++) {
      voiceFiles.push(await materializeAsset(projectDir, req.voices[i], tmpDir, `voice-${i + 1}.mp3`));
    }

    const outputName = safeName(req.outputName, 'clip-keyframe.mp4');
    const outputFile = path.join(outDir, outputName);
    const tmpOutput = path.join(tmpDir, 'output.mp4');

    const args = ['-y', '-loop', '1', '-framerate', String(fps), '-i', imageFile];
    for (const v of voiceFiles) args.push('-i', v);
    if (voiceFiles.length === 0) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');

    const zoomStep = (0.35 / frames).toFixed(6);
    let filter =
      `[0:v]scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440,` +
      `zoompan=z='min(zoom+${zoomStep},1.35)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1280x720:fps=${fps},` +
      `format=yuv420p[v]`;
    if (voiceFiles.length === 0) {
      filter += `;[1:a]atrim=0:${duration},apad[a]`;
    } else if (voiceFiles.length === 1) {
      filter += `;[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad[a]`;
    } else {
      const parts = voiceFiles.map(
        (_, i) => `[${i + 1}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
      );
      filter += `;${parts.join(';')};${voiceFiles.map((_, i) => `[a${i}]`).join('')}concat=n=${voiceFiles.length}:v=0:a=1,apad[a]`;
    }

    args.push(
      '-filter_complex', filter,
      '-map', '[v]', '-map', '[a]',
      '-t', String(duration),
      '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k',
      '-movflags', '+faststart',
      tmpOutput,
    );
    const log = await runProcess('ffmpeg', args, onProgress);
    await fs.rename(tmpOutput, outputFile);
    const data = await fs.readFile(outputFile);
    return {
      path: `assets/output/${outputName}`,
      absolutePath: outputFile,
      dataUrl: `data:video/mp4;base64,${data.toString('base64')}`,
      logTail: log.split('\n').slice(-6).join('\n'),
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Ghép các clip (đã theo thứ tự trái -> phải ở renderer) thành
 * <dự án>/output/phim-hoan-chinh.mp4, chuẩn hóa 1280x720 25fps, re-encode.
 * Clip không có audio được đệm im lặng đúng độ dài của nó.
 */
async function assembleFilm(projectDir, clips, onProgress) {
  await ensureFfmpeg();
  if (!clips || clips.length === 0) {
    throw new Error('Chưa có Node Video nào đã gắn clip để ghép. Gắn clip hoặc tạo clip từ keyframe trước.');
  }
  const outDir = path.join(projectDir, 'output');
  const tmpDir = path.join(outDir, `.tmp-ghep-${Date.now()}`);
  await fs.mkdir(tmpDir, { recursive: true });
  try {
    const files = [];
    for (let i = 0; i < clips.length; i++) {
      files.push(await materializeAsset(projectDir, clips[i], tmpDir, `clip-${i + 1}.mp4`));
    }
    const hasAudio = [];
    const durations = [];
    for (const f of files) {
      hasAudio.push(await probeHasAudio(f));
      durations.push(await probeDuration(f));
    }

    const args = ['-y'];
    for (const f of files) args.push('-i', f);
    // Input im lặng dùng chung cho clip không có audio (cắt theo từng clip bằng atrim+apad ở filter)
    const silentIndex = files.length;
    if (hasAudio.some((a) => !a)) {
      args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
    }

    const parts = [];
    files.forEach((_, i) => {
      parts.push(
        `[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,` +
          `pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,format=yuv420p[v${i}]`,
      );
      if (hasAudio[i]) {
        parts.push(`[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`);
      } else {
        // Im lặng cắt đúng độ dài clip (apad vô hạn sẽ làm concat treo)
        parts.push(`[${silentIndex}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${durations[i].toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`);
      }
    });
    const concatInputs = files.map((_, i) => `[v${i}][a${i}]`).join('');
    parts.push(`${concatInputs}concat=n=${files.length}:v=1:a=1[v][a]`);

    const outputFile = path.join(outDir, 'phim-hoan-chinh.mp4');
    const tmpOutput = path.join(tmpDir, 'phim.mp4');
    args.push(
      '-filter_complex', parts.join(';'),
      '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k',
      '-movflags', '+faststart',
      tmpOutput,
    );
    const log = await runProcess('ffmpeg', args, onProgress);
    await fs.rename(tmpOutput, outputFile);
    return {
      path: 'output/phim-hoan-chinh.mp4',
      absolutePath: outputFile,
      logTail: log.split('\n').slice(-6).join('\n'),
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Xuất gói tạo video: prompt.txt + huong-dan.txt + anh-tham-chieu/ + voice/. */
async function exportPackage(projectDir, req) {
  const pkgDir = path.join(projectDir, 'goi-tao-video', safeName(req.packageName, 'goi-video'));
  await fs.mkdir(pkgDir, { recursive: true });
  const files = [];
  await fs.writeFile(path.join(pkgDir, 'prompt.txt'), req.prompt, 'utf8');
  files.push('prompt.txt');
  await fs.writeFile(path.join(pkgDir, 'huong-dan.txt'), req.guide, 'utf8');
  files.push('huong-dan.txt');
  for (let i = 0; i < (req.images || []).length; i++) {
    const f = await materializeAsset(projectDir, req.images[i], path.join(pkgDir, 'anh-tham-chieu'), `anh-${i + 1}.png`);
    files.push(`anh-tham-chieu/${path.basename(f)}`);
  }
  for (let i = 0; i < (req.voices || []).length; i++) {
    const f = await materializeAsset(projectDir, req.voices[i], path.join(pkgDir, 'voice'), `voice-${i + 1}.mp3`);
    files.push(`voice/${path.basename(f)}`);
  }
  return { dir: pkgDir, files };
}

module.exports = { ensureFfmpeg, materializeAsset, createKeyframeClip, assembleFilm, exportPackage, FFMPEG_INSTALL_HINT };
