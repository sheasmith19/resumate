const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('driveState',ipcRenderer.sendSync('load-library'))
contextBridge.exposeInMainWorld('driveAction',(action,value)=>ipcRenderer.invoke('editor',action,value))
contextBridge.exposeInMainWorld('accountAction',action=>ipcRenderer.invoke('account',action))
