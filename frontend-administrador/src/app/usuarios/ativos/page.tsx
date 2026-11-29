'use client';

import { ListaUsuariosModulo } from '@/componentes/modulos/ListaUsuariosModulo';

export default function PaginaUsuariosAtivos() {
  return (
    <ListaUsuariosModulo
      statusFixo="ATIVOS"
      tituloSecao="Usuários Ativos"
      subtituloSecao="Contas habilitadas para jogar, depositar e solicitar saques"
    />
  );
}
