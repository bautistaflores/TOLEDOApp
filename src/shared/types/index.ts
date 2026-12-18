export type EstadoPedido = 'PENDIENTE' | 'DISPONIBLE' | 'RETIRADO';
export type Almacen = 'central' | 'rural';
export type CategoriaMaterial = 'MEDIDOR' | 'CABLE' | 'POSTE' | 'TAPA' | 'VARIOS';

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
  categoria: CategoriaMaterial;
  reserva_default?: string | null;
}

export interface PedidoItem {
  id?: number;
  pedido_id?: string;
  matricula: string;
  descripcion: string;
  um: string;
  cantidad: number;
  cantidad_retirada?: number | null;
  categoria?: CategoriaMaterial;
}

export interface Pedido {
  id: string;
  codigo_id: string | null;
  estado: EstadoPedido;
  reserva: string;
  responsable_nombre: string;
  numero_grafo?: string | null;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string;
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
  numero_grafo?: string | null;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string;
  items: PedidoItem[];
}