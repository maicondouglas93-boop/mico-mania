'use client';

import { ListaUsuariosModulo } from '@/componentes/modulos/ListaUsuariosModulo';

export default function PaginaUsuariosBloqueados() {
  return (
    <ListaUsuariosModulo
      statusFixo="BLOQUEADOS"
      tituloSecao="Usuários Bloqueados"
      subtituloSecao="Contas com acesso restrito por decisão administrativa"
    />
  );
}
