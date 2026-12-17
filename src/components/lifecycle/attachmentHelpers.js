const FORBIDDEN_EXTS = ['.html', '.htm', '.svg', '.js', '.mjs', '.cjs', '.exe', '.bat', '.cmd', '.sh', '.ps1', '.php'];

export async function readFilesForUpload(fileList, maxFiles = 6, maxBytes = 8 * 1024 * 1024) {
  const files = Array.from(fileList || []).slice(0, maxFiles);
  const results = [];
  const errors = [];

  for (const file of files) {
    const lower = (file.name || '').toLowerCase();
    if (FORBIDDEN_EXTS.some((ext) => lower.endsWith(ext))) {
      errors.push(`"${file.name}" has an unsupported or unsafe file extension.`);
      continue;
    }
    if (file.size > maxBytes) {
      errors.push(`"${file.name}" exceeds the 8 MB size limit.`);
      continue;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.readAsDataURL(file);
    });
    results.push({
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      dataUrl
    });
  }

  return { files: results, errors };
}
