export type DeliveryResult = 'share' | 'download' | 'modal' | 'cancelled';

const inAppBrowser = /FBAN|FBAV|FB_IAB|FB4A|FBIOS|FBMD|Messenger|Instagram|;\s*wv\)/i;
const mobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;
const DOWNLOAD_URL_LIFETIME = 60_000;

function isShareCancelled(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function isInAppBrowser(): boolean {
  return inAppBrowser.test(navigator.userAgent ?? '');
}

function isMobileOrTouchDevice(): boolean {
  if (mobileUserAgent.test(navigator.userAgent ?? '')) return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

/** When a modal opens, its owner must revoke the URL when it replaces or closes the preview. */
export async function deliverPoster(
  blob: Blob, filename: string, onModal: (url: string) => void,
): Promise<DeliveryResult> {
  const inApp = isInAppBrowser();

  if (!inApp && isMobileOrTouchDevice() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    const data = { files: [new File([blob], filename, { type: blob.type })] };
    try {
      if (navigator.canShare(data)) {
        await navigator.share(data);
        return 'share';
      }
    } catch (error) {
      if (isShareCancelled(error)) return 'cancelled';
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  if ('download' in anchor && !inApp) {
    try {
      anchor.href = url;
      anchor.download = filename;
      anchor.hidden = true;
      document.body.append(anchor);
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME);
      return 'download';
    } catch {
      // Fall through to the image preview if the browser refuses the click.
    } finally {
      anchor.remove();
    }
  }
  try {
    onModal(url);
    return 'modal';
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
