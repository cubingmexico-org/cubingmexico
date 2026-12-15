import { useEffect, useRef } from "react";

/**
 * Reads the first uploaded file as a data URL into `setBackground`.
 * Only clears the store when files go from non-empty to empty (user removed
 * the dropzone file), so a cloud load that hydrates files shortly after
 * setting the store is not wiped by an intermediate empty `files` render.
 */
export function useBackgroundFile(
  files: File[],
  setBackground: (dataUrl: string | undefined) => void,
) {
  const hadFileRef = useRef(files.length > 0);

  useEffect(() => {
    const file = files[0];
    if (!file) {
      if (hadFileRef.current) {
        setBackground(undefined);
      }
      hadFileRef.current = false;
      return;
    }
    hadFileRef.current = true;
    const reader = new FileReader();
    reader.onload = (e) => {
      setBackground(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, [files, setBackground]);
}
