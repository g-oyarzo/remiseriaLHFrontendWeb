import type {
  Cliente,
  ClienteDetalle,
  ConData,
  ConMensaje,
  EstadoVehiculo,
  Marca,
  Paginado,
  Vehiculo,
  VehiculoDetalle,
} from '@/types/api';
import { get, post, put, todasLasPaginas } from './http';

export interface DatosVehiculo {
  marca_id: number;
  modelo: string;
  patente: string;
  color: string;
  anio: number;
  estado?: EstadoVehiculo;
}

export const vehiculosService = {
  listar(filtros: { estado?: EstadoVehiculo | ''; page?: number; per_page?: number }, signal?: AbortSignal) {
    return get<Paginado<Vehiculo>>('/admin/vehiculos', { ...filtros }, { signal });
  },

  todos(signal?: AbortSignal) {
    return todasLasPaginas((page) => get<Paginado<Vehiculo>>('/admin/vehiculos', { per_page: 100, page }, { signal }));
  },

  async obtener(id: number, signal?: AbortSignal): Promise<VehiculoDetalle> {
    const res = await get<ConData<VehiculoDetalle>>(`/admin/vehiculos/${id}`, undefined, { signal });
    return res.data;
  },

  crear(datos: DatosVehiculo) {
    return post<ConMensaje<Vehiculo>>('/admin/vehiculos', datos);
  },

  /** PUT parcial: el backend valida cada campo con "sometimes". No existe la baja de vehículos. */
  actualizar(id: number, datos: Partial<DatosVehiculo>) {
    return put<ConMensaje<Vehiculo>>(`/admin/vehiculos/${id}`, datos);
  },
};

export const marcasService = {
  async listar(signal?: AbortSignal): Promise<Marca[]> {
    const res = await get<ConData<Marca[]>>('/marcas', undefined, { signal });
    return res.data;
  },
};

export interface DatosCliente {
  dni: string;
  nombre: string;
  apellido: string;
  telefono?: string | null;
}

export const clientesService = {
  /** GET /admin/clientes con búsqueda `q` (nombre, apellido, DNI o teléfono; BACK-007). */
  listar(filtros: { page?: number; per_page?: number; q?: string }, signal?: AbortSignal) {
    return get<Paginado<Cliente>>('/admin/clientes', { ...filtros }, { signal });
  },

  /** POST /admin/clientes: alta sin cuenta (el cliente puede registrarse luego en la app). */
  crear(datos: DatosCliente) {
    return post<ConMensaje<Cliente>>('/admin/clientes', datos);
  },

  /** PUT /admin/clientes/{id}: corrige datos personales (no toca email ni contraseña). */
  actualizar(id: number, datos: DatosCliente) {
    return put<ConMensaje<Cliente>>(`/admin/clientes/${id}`, datos);
  },

  async obtener(id: number, signal?: AbortSignal): Promise<ClienteDetalle> {
    const res = await get<ConData<ClienteDetalle>>(`/admin/clientes/${id}`, undefined, { signal });
    return res.data;
  },
};
