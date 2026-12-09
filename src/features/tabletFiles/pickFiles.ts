import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { explainPermissionDenied } from '@/lib/permissionPrompts';
import { MAX_FILES, type SendFile } from './rules';

export type PickSource = 'files' | 'photos';

const sizeOf = (uri: string, size?: number) => size ?? new File(uri).size ?? 0;

async function fromFiles(): Promise<SendFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: true,
  });
  if (result.canceled) return [];
  return result.assets.map((a) => ({
    uri: a.uri,
    name: a.name,
    type: a.mimeType ?? 'application/octet-stream',
    size: sizeOf(a.uri, a.size),
  }));
}

async function fromPhotos(): Promise<SendFile[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    explainPermissionDenied('photos');
    return [];
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    allowsMultipleSelection: true,
    selectionLimit: MAX_FILES,
  });
  if (result.canceled) return [];
  return result.assets.map((a, i) => ({
    uri: a.uri,
    name: a.fileName ?? `photo-${Date.now()}-${i + 1}.jpg`,
    type: a.mimeType ?? 'image/jpeg',
    size: sizeOf(a.uri, a.fileSize),
  }));
}

export const pickFiles = (source: PickSource) => (source === 'files' ? fromFiles() : fromPhotos());
