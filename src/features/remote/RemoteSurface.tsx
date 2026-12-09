import { useEffect, useRef, useState } from 'react';
import { AppState, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { RTCView } from 'react-native-webrtc';

import type { Point } from './control';
import { clampZoom, NO_ZOOM, videoFrame, type Size, type Zoom } from './geometry';
import { createGestures } from './gestures';
import { sendControl } from './lifecycle';
import { styles } from './styles';

/** The tablet's screen, with the touch layer over it. */
export function RemoteSurface({
  streamUrl,
  zoom,
  onZoom,
}: {
  streamUrl: string;
  zoom: Zoom;
  onZoom: (zoom: Zoom) => void;
}) {
  const [view, setView] = useState<Size>({ width: 0, height: 0 });
  const surface = useRef<View>(null);
  const latest = useRef({ view, zoom, video: null as Size | null, origin: { x: 0, y: 0 } });
  useEffect(() => {
    latest.current.view = view;
    latest.current.zoom = zoom;
  }, [view, zoom]);

  const gestures = useRef<ReturnType<typeof createGestures>>(null);
  useEffect(() => {
    const handler = createGestures({
      view: () => latest.current.view,
      video: () => latest.current.video,
      zoom: () => latest.current.zoom,
      setZoom: (next) => {
        latest.current.zoom = next;
        onZoom(next);
      },
      send: sendControl,
    });
    gestures.current = handler;
    // A finger left down when the app is backgrounded must not stay pressed on the tablet.
    const sub = AppState.addEventListener('change', (s) => s === 'background' && handler.cancel());
    return () => {
      sub.remove();
      handler.cancel();
    };
  }, [onZoom]);

  const layout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setView({ width, height });
    onZoom(clampZoom(zoom.scale > 1 ? zoom : NO_ZOOM, { width, height }));
    surface.current?.measureInWindow((x, y) => {
      latest.current.origin = { x, y };
    });
  };
  const touches = (event: GestureResponderEvent): Point[] =>
    event.nativeEvent.touches.map((t) => ({
      x: t.pageX - latest.current.origin.x,
      y: t.pageY - latest.current.origin.y,
    }));

  return (
    <View ref={surface} style={styles.surface} onLayout={layout} collapsable={false}>
      <View style={[styles.video, videoFrame(view, zoom)]} pointerEvents="none">
        <RTCView
          streamURL={streamUrl}
          objectFit="contain"
          style={styles.fill}
          onDimensionsChange={(e) => {
            const { width, height } = e.nativeEvent;
            latest.current.video = width > 0 && height > 0 ? { width, height } : null;
          }}
        />
      </View>
      <View
        style={styles.touch}
        accessibilityLabel="Tablet screen"
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => gestures.current?.update(touches(e))}
        onResponderStart={(e) => gestures.current?.update(touches(e))}
        onResponderMove={(e) => gestures.current?.update(touches(e))}
        onResponderRelease={() => gestures.current?.release()}
        onResponderTerminate={() => gestures.current?.cancel()}
      />
    </View>
  );
}
