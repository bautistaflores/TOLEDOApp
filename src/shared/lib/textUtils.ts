export function normalizarBusqueda(texto: string): string {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }
  
  export function incluyeNormalizado(
    texto: string | number | null | undefined,
    busqueda: string
  ): boolean {
    if (!busqueda.trim()) return true;
    if (texto === null || texto === undefined) return false;
    return normalizarBusqueda(String(texto)).includes(normalizarBusqueda(busqueda));
  }