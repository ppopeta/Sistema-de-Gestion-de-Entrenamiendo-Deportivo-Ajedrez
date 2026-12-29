import { useSyncExternalStore } from 'react';

const suscribir = (avisar: () => void) => {
  addEventListener('online', avisar);
  addEventListener('offline', avisar);
  return () => {
    removeEventListener('online', avisar);
    removeEventListener('offline', avisar);
  };
};

export function Conexion() {
  const conectado = useSyncExternalStore(suscribir, () => navigator.onLine);
  return conectado ? null : <span className="pastilla aviso">Sin conexión: puedes seguir trabajando</span>;
}
