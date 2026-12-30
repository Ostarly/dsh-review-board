export function preview(asset) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(asset.width, asset.height));
  canvas.width = Math.max(1, Math.round(asset.width * scale));
  canvas.height = Math.max(1, Math.round(asset.height * scale));
  canvas.getContext('2d').drawImage(asset.bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png').split(',')[1];
}
