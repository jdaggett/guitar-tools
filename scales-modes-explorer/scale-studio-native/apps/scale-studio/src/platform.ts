// The bits that differ between Electron and a plain browser.
declare global { interface Window { scaleStudio?: { saveFile(name: string, data: Uint8Array): Promise<boolean>; platform: string } } }

/** save a file: Electron shows a Save dialog; a browser downloads it */
export async function saveFile(name: string, data: Uint8Array): Promise<boolean> {
  if (window.scaleStudio) return window.scaleStudio.saveFile(name, data);
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/octet-stream' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
