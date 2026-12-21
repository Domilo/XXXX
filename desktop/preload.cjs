const { contextBridge, ipcRenderer, webUtils } = require("electron");
const invoke =
  (method) =>
  (...args) =>
    ipcRenderer.invoke(method, ...args);
const listen = (event) => (callback) => {
  const listener = (_, data) => callback(data);
  ipcRenderer.on(event, listener);
  return () => ipcRenderer.removeListener(event, listener);
};
contextBridge.exposeInMainWorld("vault", {
  list: invoke("list"),
  pick: invoke("pick"),
  drop: (file) => invoke("drop", webUtils.getPathForFile(file)),
  edit: invoke("edit"),
  remove: invoke("remove"),
  refresh: invoke("refresh"),
  demo: invoke("demo"),
  reveal: invoke("reveal"),
  backup: invoke("backup"),
  read: invoke("read"),
  copy: invoke("copy"),
  progress: listen("progress"),
  thumbs: listen("thumbs"),
  drag: (id) => ipcRenderer.send("drag", id),
});
