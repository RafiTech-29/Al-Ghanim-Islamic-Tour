export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function isValidImageSource(value: string): boolean {
  const source = value.trim();
  if (source.startsWith('/') && source.length > 1 && !source.startsWith('//')) return true;
  if (/^data:image\/[^;,]+;base64,[A-Za-z0-9+/]+={0,2}$/i.test(source)) return true;
  return isValidHttpUrl(source);
}

export function isValidTargetLink(value: string): boolean {
  const target = value.trim();
  if (target.startsWith('#') && target.length > 1) return true;
  if (target.startsWith('/') && target.length > 1 && !target.startsWith('//')) return true;
  return isValidHttpUrl(target);
}
