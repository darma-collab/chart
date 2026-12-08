const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_NAME = "Chart Generator";
let win = null;
let dataDir = null;
let backedUp = false;
let lastPngDir = null;

/** Portable build: keep data next to the .exe so it travels with it. Fallback: %APPDATA%. */
function resolveDataDir() {
  const candidates = [];
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    candidates.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR, `${APP_NAME} Data`));
  }
  candidates.push(path.join(app.getPath("userData"), "data"));
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, ".write-test");
      fs.writeFileSync(probe, "ok");
      fs.unlinkSync(probe);
      return dir;
    } catch {
      /* try next */
    }
  }
  throw new Error("No writable folder for app data");
}

const dataFile = () => path.join(dataDir, "data.json");
const backupFile = () => path.join(dataDir, "data.backup.json");

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeData(json) {
  JSON.parse(json); // never write something we can't read back
  // keep a copy of what was on disk when this session started
  if (!backedUp && fs.existsSync(dataFile())) {
    fs.copyFileSync(dataFile(), backupFile());
    backedUp = true;
  }
  const tmp = dataFile() + ".tmp";
  fs.writeFileSync(tmp, json, "utf8");
  fs.renameSync(tmp, dataFile());
}

ipcMain.handle("data:load", () => readJson(dataFile()) ?? readJson(backupFile()));
ipcMain.handle("data:save", (_e, json) => {
  try {
    writeData(json);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
ipcMain.on("data:saveSync", (e, json) => {
  try {
    writeData(json);
    e.returnValue = true;
  } catch {
    e.returnValue = false;
  }
});
ipcMain.handle("data:dir", () => dataDir);
ipcMain.handle("data:openDir", () => shell.openPath(dataDir));

ipcMain.handle("png:save", async (_e, dataUrl, fileName) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: "Save chart as PNG",
    defaultPath: path.join(lastPngDir || app.getPath("pictures"), fileName),
    filters: [{ name: "PNG image", extensions: ["png"] }],
  });
  if (canceled || !filePath) return { ok: false, canceled: true };
  const base64 = String(dataUrl).replace(/^data:image\/png;base64,/, "");
  fs.writeFileSync(filePath, Buffer.from(base64, "base64"));
  lastPngDir = path.dirname(filePath);
  return { ok: true, path: filePath };
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 600,
    title: APP_NAME,
    backgroundColor: "#F5F6F9",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  // open external links in the default browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
}

// one instance only, so two windows can't overwrite each other's data
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    dataDir = resolveDataDir();
    // macOS needs its standard menu for Cmd+C/V/Z/Q to work in text fields
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);
    createWindow();
  });
  app.on("window-all-closed", () => app.quit());
}
