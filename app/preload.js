'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bingoApi', {
  listDesigns: () => ipcRenderer.invoke('designs:list'),
  openDesignsFolder: () => ipcRenderer.invoke('designs:openFolder'),
  pickDesignImage: () => ipcRenderer.invoke('designs:pickImage'),
  saveDesign: (design, sourceImagePath) => ipcRenderer.invoke('designs:save', { design, sourceImagePath }),
  deleteDesign: (designId) => ipcRenderer.invoke('designs:delete', designId),
  getEmbeddedFontsCss: () => ipcRenderer.invoke('fonts:getEmbeddedCss'),
  exportPdf: (payload) => ipcRenderer.invoke('export:pdf', payload),
  printCards: (payload) => ipcRenderer.invoke('export:print', payload),
  exportPngSingle: (payload) => ipcRenderer.invoke('export:pngSingle', payload),
  exportPngBatch: (payload) => ipcRenderer.invoke('export:pngBatch', payload),
  openFile: (targetPath) => ipcRenderer.invoke('export:openFile', targetPath),
  saveProject: (projectData) => ipcRenderer.invoke('project:save', projectData),
  loadProject: () => ipcRenderer.invoke('project:load'),
  importItemsTxt: () => ipcRenderer.invoke('items:importTxt')
});
