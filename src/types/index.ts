export type EstadoPedido = 'PENDIENTE' | 'DISPONIBLE' | 'RETIRADO';
export type Almacen = 'central' | 'rural';

export interface Perfil {
  id: string;
  nombre: string;
}

export interface Responsable {
  id: number;
  nombre: string;
  reserva_default: string;
}

export interface MaterialCatalogo {
  id: number;
  matricula: string;
  descripcion: string;
  um: string;
}

export interface PedidoItem {
  id?: number;
  pedido_id?: string;
  matricula: string;
  descripcion: string;
  um: string;
  cantidad: number;
}

export interface Pedido {
  id: string;
  codigo_id: string | null;
  estado: EstadoPedido;
  reserva: string;
  responsable_nombre: string;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string; // Formato YYYY-MM-DD desde Postgres
  creado_por: string | null;
  actualizado_por: string | null;
  created_at: string;
  updated_at: string;
  retirado_at: string | null;
  pedido_items: PedidoItem[];
  creador?: { nombre: string } | null;
  actualizador?: { nombre: string } | null;
}

export interface NuevoPedidoInput {
  reserva: string;
  responsable_nombre: string;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string; // YYYY-MM-DD
  items: PedidoItem[];
}