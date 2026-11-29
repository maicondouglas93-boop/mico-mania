'use client';

import { ListaUsuariosModulo } from '@/componentes/modulos/ListaUsuariosModulo';

export default function PaginaAdministradoresConfiguracoes() {
  return (
    <ListaUsuariosModulo
      papelFixo="ADMINISTRADOR"
      tituloSecao="Equipe Administrativa"
      subtituloSecao="Contas com permissão de acesso ao painel administrativo Mico Mania"
    />
  );
}
