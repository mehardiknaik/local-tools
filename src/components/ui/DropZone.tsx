import { useRef, useState, type ReactNode } from 'react';
import style from './DropZone.module.scss';
import Icon from './Icon';
import { cx } from './cx';

/** Click to pick files, or drop them on the zone. */
const DropZone = ({
  onFiles,
  multiple = true,
  accept,
  disabled,
  title = 'Drop files here or click to choose',
  hint
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  disabled?: boolean;
  title?: ReactNode;
  hint?: ReactNode;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <>
      <button
        type="button"
        className={cx(style.zone, over && style.active)}
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
        }}>
        <Icon name="upload" size={28} />
        <strong>{title}</strong>
        {hint && <span>{hint}</span>}
      </button>
      <input
        ref={input}
        type="file"
        className={style.input}
        multiple={multiple}
        accept={accept}
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files?.length) onFiles([...e.target.files]);
          e.target.value = '';
        }}
      />
    </>
  );
};

export default DropZone;
