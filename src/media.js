const VIMEO_HOSTS = new Set(['player.vimeo.com']);
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);

/**
 * `src`를 바꿔 다시 로드 중인 iframe과, 그 사이에 받은 마지막 명령입니다.
 * 값이 `null`이면 로드만 기다리는 중이고, 로드가 끝나면 항목을 지운 뒤 명령을 한 번 보냅니다.
 */
const queuedCommands = new WeakMap();

function readMediaUrl(iframe) {
  const source = iframe.getAttribute('src') || '';
  if (!source) return null;

  try {
    return new URL(source, document.baseURI);
  } catch {
    return null;
  }
}

function playerOrigin() {
  const origin = globalThis.location?.origin;
  return origin && origin !== 'null' ? origin : null;
}

function iframeCommand(iframe, command) {
  const url = readMediaUrl(iframe);
  if (!url) return;

  if (VIMEO_HOSTS.has(url.hostname)) {
    iframe.contentWindow?.postMessage({ method: command }, url.origin);
    return;
  }

  if (!YOUTUBE_HOSTS.has(url.hostname)) return;

  // enablejsapi가 없으면 YouTube 플레이어는 명령을 무시합니다.
  if (url.searchParams.get('enablejsapi') !== '1') return;

  // 다시 로드 중이면 마지막 명령만 남겨 두었다가 로드가 끝난 뒤에 보냅니다.
  if (queuedCommands.has(iframe)) {
    queuedCommands.set(iframe, command);
    return;
  }

  iframe.contentWindow?.postMessage(
    JSON.stringify({
      event: 'command',
      func: command === 'play' ? 'playVideo' : 'pauseVideo',
      args: [],
    }),
    url.origin,
  );
}

/**
 * YouTube iframe은 `enablejsapi=1`이 있어야 postMessage 명령을 받습니다.
 * `[fs-video]` 안의 YouTube iframe에 해당 파라미터를 채우고, 원래 `src`를 되돌리는 함수를 돌려줍니다.
 * `src`를 바꾸면 플레이어가 한 번 다시 로드되므로 로드가 끝나기 전의 명령은 보류했다가 보냅니다.
 */
export function prepareRouteMedia(root) {
  const restores = [];

  for (const iframe of root.querySelectorAll('[fs-video] iframe')) {
    const url = readMediaUrl(iframe);
    if (!url || !YOUTUBE_HOSTS.has(url.hostname)) continue;
    if (url.searchParams.get('enablejsapi') === '1') continue;

    url.searchParams.set('enablejsapi', '1');
    const origin = playerOrigin();
    if (origin && !url.searchParams.has('origin')) url.searchParams.set('origin', origin);

    restores.push([iframe, iframe.getAttribute('src')]);
    queuedCommands.set(iframe, null);
    iframe.addEventListener(
      'load',
      () => {
        const command = queuedCommands.get(iframe);
        queuedCommands.delete(iframe);
        if (command) iframeCommand(iframe, command);
      },
      { once: true },
    );
    iframe.setAttribute('src', url.toString());
  }

  return () => {
    for (const [iframe, source] of restores) {
      // 복원 뒤에는 보류 중인 명령을 보내지 않고 대기 상태도 남기지 않습니다.
      queuedCommands.delete(iframe);
      iframe.setAttribute('src', source);
    }
  };
}

function forEachRouteMedia(element, callback) {
  if (!element) return;
  element.querySelectorAll('video').forEach((video) => callback(video, 'video'));
  element.querySelectorAll('iframe').forEach((iframe) => callback(iframe, 'iframe'));
}

export function playRouteMedia(element) {
  forEachRouteMedia(element, (media, type) => {
    if (type === 'iframe') {
      iframeCommand(media, 'play');
      return;
    }
    media.play?.()?.catch?.(() => {});
  });
}

export function pauseRouteMedia(element) {
  forEachRouteMedia(element, (media, type) => {
    if (type === 'iframe') iframeCommand(media, 'pause');
    else media.pause?.();
  });
}
