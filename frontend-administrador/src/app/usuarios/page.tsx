'use client';

import { ListaUsuariosModulo } from '@/componentes/modulos/ListaUsuariosModulo';

export default function PaginaTodosUsuarios() {
  return (
    <ListaUsuariosModulo
      tituloSecao="Todos os Usuários"
      subtituloSecao="Base completa de jogadores e administradores registrados na plataforma"
    />
  );
}
