(() => {
  const maxInput = 20_000_000;
  const maxUpload = 1_000_000;
  const uploadError = code => new Error(code);
  const encode = (canvas, quality) => new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(uploadError('invalid_photo')), 'image/jpeg', quality);
  });

  async function prepare(file) {
    if (!file?.size) throw uploadError('invalid_photo');
    if (file.size > maxInput) throw uploadError('photo_too_large');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(uploadError('invalid_photo'));
        image.src = url;
      });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw uploadError('invalid_photo');
      for (const [dimension, quality] of [[1200, .86], [1200, .72], [960, .74], [720, .72]]) {
        const scale = Math.min(1, dimension / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        ctx.fillStyle = '#173335';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await encode(canvas, quality);
        if (blob.size <= maxUpload) return blob;
      }
      throw uploadError('photo_too_large');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  window.MZActiveProfilePhoto = { prepare, maxInput };
})();
