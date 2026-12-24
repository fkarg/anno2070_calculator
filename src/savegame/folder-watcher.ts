import { isSwwFile } from './import-sww';

export type DirectoryHandleLike = {
  readonly name: string;
  values(): AsyncIterableIterator<
    | { readonly kind: 'file'; readonly name: string; getFile(): Promise<File> }
    | { readonly kind: 'directory'; readonly name: string }
  >;
};

type WindowWithDirectoryPicker = Window & {
  showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
};

export function supportsFolderWatch(): boolean {
  return typeof window !== 'undefined'
    && typeof (window as WindowWithDirectoryPicker).showDirectoryPicker === 'function';
}

export async function pickSavegamesFolder(): Promise<DirectoryHandleLike | null> {
  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker;
  if (!picker) {
    throw new Error('Folder watching requires a Chromium browser (Chrome, Edge, or Brave).');
  }
  try {
    return await picker({ id: 'anno2070-savegames', mode: 'read' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    if (error instanceof DOMException && error.name === 'SecurityError') {
      throw new Error(
        'Browser blocked access to that system folder (such as AppData). Use drag-and-drop or Import .sww save instead, or pick the Documents\\ANNO 2070\\Accounts\\...\\savegames subfolder.',
        { cause: error },
      );
    }
    throw error;
  }
}

export async function findLatestSwwFile(dir: DirectoryHandleLike): Promise<File | null> {
  let latest: File | null = null;
  for await (const entry of dir.values()) {
    if (entry.kind !== 'file' || !isSwwFile(entry)) continue;
    const file = await entry.getFile();
    if (!latest || file.lastModified > latest.lastModified) {
      latest = file;
    }
  }
  return latest;
}

export function fileVersionKey(file: Pick<File, 'name' | 'lastModified' | 'size'>): string {
  return `${file.name}:${file.lastModified}:${file.size}`;
}
