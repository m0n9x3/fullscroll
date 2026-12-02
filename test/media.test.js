import { afterEach, describe, expect, it, vi } from 'vitest';
import { pauseRouteMedia, playRouteMedia, prepareRouteMedia } from '../src/media.js';

function mountIframe(source) {
  document.body.innerHTML = `<section><iframe src="${source}"></iframe></section>`;
  const section = document.querySelector('section');
  const iframe = section.querySelector('iframe');
  const postMessage = vi.spyOn(iframe.contentWindow, 'postMessage').mockImplementation(() => {});
  return { section, postMessage };
}

function mountVideoIframe(source) {
  document.body.innerHTML = `<section fs-video><iframe src="${source}"></iframe></section>`;
  const section = document.querySelector('section');
  const iframe = section.querySelector('iframe');
  const postMessage = vi.spyOn(iframe.contentWindow, 'postMessage').mockImplementation(() => {});
  return { section, iframe, postMessage };
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('route media', () => {
  it('targets the exact Vimeo origin', () => {
    const { section, postMessage } = mountIframe('https://player.vimeo.com/video/123');

    playRouteMedia(section);
    pauseRouteMedia(section);

    expect(postMessage).toHaveBeenNthCalledWith(1, { method: 'play' }, 'https://player.vimeo.com');
    expect(postMessage).toHaveBeenNthCalledWith(2, { method: 'pause' }, 'https://player.vimeo.com');
  });

  it('supports privacy-enhanced YouTube embeds with an exact origin', () => {
    const { section, postMessage } = mountIframe(
      'https://www.youtube-nocookie.com/embed/abc?enablejsapi=1',
    );

    playRouteMedia(section);

    const [payload, origin] = postMessage.mock.calls[0];
    expect(JSON.parse(payload)).toEqual({ event: 'command', func: 'playVideo', args: [] });
    expect(origin).toBe('https://www.youtube-nocookie.com');
  });

  it('does not message unrelated hosts containing a player name in their URL', () => {
    const { section, postMessage } = mountIframe('https://example.com/embed?next=youtube.com');

    playRouteMedia(section);

    expect(postMessage).not.toHaveBeenCalled();
  });

  it('skips YouTube players that cannot receive the IFrame API commands', () => {
    const { section, postMessage } = mountIframe('https://www.youtube.com/embed/abc');

    playRouteMedia(section);
    pauseRouteMedia(section);

    expect(postMessage).not.toHaveBeenCalled();
  });
});

describe('prepareRouteMedia', () => {
  it('enables the YouTube IFrame API and restores the author src', () => {
    const { iframe } = mountVideoIframe('https://www.youtube.com/embed/abc?start=5');

    const restore = prepareRouteMedia(document.body);
    const prepared = new URL(iframe.getAttribute('src'));

    expect(prepared.searchParams.get('enablejsapi')).toBe('1');
    expect(prepared.searchParams.get('start')).toBe('5');
    expect(prepared.searchParams.get('origin')).toBe(window.location.origin);

    restore();
    expect(iframe.getAttribute('src')).toBe('https://www.youtube.com/embed/abc?start=5');
  });

  it('keeps an author-provided origin and skips players that are already enabled', () => {
    const { iframe } = mountVideoIframe(
      'https://www.youtube.com/embed/abc?enablejsapi=1&origin=https://example.com',
    );
    const source = iframe.getAttribute('src');

    const restore = prepareRouteMedia(document.body);

    expect(iframe.getAttribute('src')).toBe(source);

    restore();
    expect(iframe.getAttribute('src')).toBe(source);
  });

  it('leaves iframes outside fs-video and Vimeo players alone', () => {
    document.body.innerHTML = [
      '<div><iframe src="https://www.youtube.com/embed/outside"></iframe></div>',
      '<section fs-video><iframe src="https://player.vimeo.com/video/1"></iframe></section>',
    ].join('');

    const restore = prepareRouteMedia(document.body);

    expect(document.querySelector('div iframe').getAttribute('src')).toBe(
      'https://www.youtube.com/embed/outside',
    );
    expect(document.querySelector('section iframe').getAttribute('src')).toBe(
      'https://player.vimeo.com/video/1',
    );

    restore();
  });

  it('keeps only the last command received while the player reloads', () => {
    const { section, iframe } = mountVideoIframe('https://www.youtube.com/embed/abc');

    const restore = prepareRouteMedia(document.body);
    const postMessage = vi.spyOn(iframe.contentWindow, 'postMessage').mockImplementation(() => {});

    playRouteMedia(section);
    pauseRouteMedia(section);
    expect(postMessage).not.toHaveBeenCalled();

    iframe.dispatchEvent(new Event('load'));

    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(JSON.parse(postMessage.mock.calls[0][0]).func).toBe('pauseVideo');

    restore();
  });

  it('waits for the reloaded player to load before sending the queued command', () => {
    const { section, iframe } = mountVideoIframe('https://www.youtube.com/embed/abc');

    const restore = prepareRouteMedia(document.body);
    // src를 바꾸면 iframe의 contentWindow가 교체되므로 다시 로드된 창에 스파이를 설치합니다.
    const postMessage = vi.spyOn(iframe.contentWindow, 'postMessage').mockImplementation(() => {});

    playRouteMedia(section);
    expect(postMessage).not.toHaveBeenCalled();

    iframe.dispatchEvent(new Event('load'));

    const [payload, origin] = postMessage.mock.calls[0];
    expect(JSON.parse(payload)).toEqual({ event: 'command', func: 'playVideo', args: [] });
    expect(origin).toBe('https://www.youtube.com');

    restore();
  });
});
