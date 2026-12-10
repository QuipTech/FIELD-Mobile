import { NativeModule, requireNativeModule } from 'expo';

/** Records a received WebRTC video track to a WebM file that grows while the session runs. */
declare class FieldRecorderModule extends NativeModule {
  /** True when the device can encode VP8 and Opus. */
  isSupported(): boolean;
  /** Starts recording the remote video track; resolves with the WebM file path. */
  start(pcId: number, trackId: string): Promise<string>;
  /** After a reconnect: keep recording from the new video track. */
  attach(pcId: number, trackId: string): void;
  setMicEnabled(on: boolean): void;
  pause(): void;
  resume(): void;
  /** Bytes written so far. */
  size(): number;
  /** The encoder's failure, if it stopped. */
  failure(): string | null;
  /** Stops and resolves with the final size in bytes. */
  stop(): Promise<number>;
  /** Copies a byte range of the file to a new file and resolves with its path. */
  readRange(path: string, offset: number, length: number): Promise<string>;
  deleteFile(path: string): boolean;
}

export default requireNativeModule<FieldRecorderModule>('FieldRecorder');
