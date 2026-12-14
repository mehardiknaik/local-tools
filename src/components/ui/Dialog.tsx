import { useEffect, useRef, type ReactNode } from 'react';
import style from './Dialog.module.scss';

/**
 * Modal built on the native <dialog> element: focus trap, Escape to close and
 * the backdrop come from the browser.
 */
const Dialog = ({
  open,
  onClose,
  title,
  description,
  children,
  footer
}: {
  open: boolean;
  /** Escape key. */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
}) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={style.dialog}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}>
      {open && (
        <>
          <h2 className={style.title}>{title}</h2>
          {description && <p className={style.description}>{description}</p>}
          {children && <div className={style.body}>{children}</div>}
          {footer && <div className={style.footer}>{footer}</div>}
        </>
      )}
    </dialog>
  );
};

export default Dialog;
