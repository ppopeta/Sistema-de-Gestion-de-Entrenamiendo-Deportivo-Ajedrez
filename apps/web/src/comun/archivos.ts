/** Lee un archivo de texto. Los PGN antiguos de ChessBase no usan UTF-8, sino la codificación de Windows. */
export async function leerTexto(archivo: File): Promise<string> {
  const datos = await archivo.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(datos);
  } catch {
    return new TextDecoder('windows-1252').decode(datos);
  }
}

export function descargarPgn(nombre: string, pgn: string): void {
  const url = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombre.replace(/[\\/:*?"<>|]/g, '-').trim() || 'estudio'}.pgn`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
