const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const ffmpegTools = require('./ffmpeg.cjs');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    backgroundColor: '#0b0e14',
    title: 'Xưởng Phim Canvas',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const devUrl = process.env.XUONG_PHIM_DEV_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function run(cmd, args, timeoutMs = 8000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        out: `${stdout || ''}${stderr || ''}`.trim(),
        code: err && typeof err.code === 'string' ? err.code : undefined,
      });
    });
  });
}

async function checkPython() {
  for (const cmd of process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']) {
    const r = await run(cmd, ['--version']);
    if (r.ok) return { cmd, version: r.out.split('\n')[0] };
  }
  return null;
}

ipcMain.handle('env:check', async () => {
  const python = await checkPython();
  const ffmpegRun = await run('ffmpeg', ['-version']);
  let vieneu = { found: false, detail: 'Chưa kiểm tra được vì chưa có Python.' };
  if (python) {
    const pip = await run(python.cmd, ['-m', 'pip', 'show', 'vieneu-tts'], 15000);
    vieneu = pip.ok
      ? { found: true, detail: pip.out.split('\n').slice(0, 2).join(' · ') }
      : { found: false, detail: 'Chưa cài gói vieneu-tts trong Python này (GĐ2 mới cần).' };
  }
  return {
    python: python
      ? { found: true, version: python.version, detail: `Lệnh: ${python.cmd}` }
      : { found: false, detail: 'Không tìm thấy Python trên máy.' },
    ffmpeg: ffmpegRun.ok
      ? { found: true, version: ffmpegRun.out.split('\n')[0], detail: 'Lệnh: ffmpeg' }
      : { found: false, detail: 'Không tìm thấy ffmpeg trong PATH.' },
    vieneu,
  };
});

ipcMain.handle('project:openDir', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Chọn thư mục dự án phim',
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
});

ipcMain.handle('project:save', async (_e, dir, json) => {
  await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
  await fs.writeFile(path.join(dir, 'project.json'), json, 'utf8');
});

ipcMain.handle('project:load', async (_e, dir) => {
  try {
    return await fs.readFile(path.join(dir, 'project.json'), 'utf8');
  } catch {
    return null;
  }
});

ipcMain.handle('asset:save', async (_e, dir, fileName, dataUrl) => {
  const safeName = path.basename(fileName).replace(/[^\w.\- ]+/g, '_') || 'asset.bin';
  const assetsDir = path.join(dir, 'assets');
  await fs.mkdir(assetsDir, { recursive: true });
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  await fs.writeFile(path.join(assetsDir, safeName), Buffer.from(base64, 'base64'));
  return `assets/${safeName}`;
});

ipcMain.handle('asset:read', async (_e, dir, relativePath) => {
  try {
    const file = path.join(dir, relativePath);
    const data = await fs.readFile(file);
    const ext = path.extname(file).toLowerCase();
    const mime = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.png': 'image/png',
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' }[ext]
      || 'application/octet-stream';
    return `data:${mime};base64,${data.toString('base64')}`;
  } catch {
    return null;
  }
});

function progressSender(event) {
  return (line) => {
    if (!event.sender.isDestroyed()) event.sender.send('ffmpeg:progress', line);
  };
}

ipcMain.handle('package:export', async (_e, dir, req) => ffmpegTools.exportPackage(dir, req));

ipcMain.handle('ffmpeg:keyframeClip', async (event, dir, req) =>
  ffmpegTools.createKeyframeClip(dir, req, progressSender(event)));

ipcMain.handle('ffmpeg:assemble', async (event, dir, clips) =>
  ffmpegTools.assembleFilm(dir, clips, progressSender(event)));

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
