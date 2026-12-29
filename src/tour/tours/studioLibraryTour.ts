import type { TourDefinition } from "../types";

/**
 * Contextual Spotlight tour for the Studio Library (`studio-library` / `MySongsLibrary`).
 */
export const STUDIO_LIBRARY_TOUR: TourDefinition = {
  id: "studio-library",
  label: "Tour da Biblioteca do Estúdio",
  steps: [
    {
      id: "studio-lib-create",
      target: "studio-lib-create",
      placement: "bottom",
      copy: {
        title: "Criar Nova Música",
        body: "Clique aqui para abrir um rascunho em branco no Editor e criar seu próprio groove, virada ou exercício do zero.",
        kidsTitle: "Criar Batida Nova 🥁",
        kidsBody: "Aperte o botão + para inventar sua própria música de bateria do zero!",
      },
    },
    {
      id: "studio-lib-import",
      target: "studio-lib-import",
      placement: "bottom",
      copy: {
        title: "Importar Arquivos e Partituras",
        body: "Importe charts nos formatos .json, .mid e .musicxml, ou tire foto de uma partitura de bateria para converter automaticamente com IA.",
        kidsTitle: "Trazer Músicas de Fora 📂",
        kidsBody: "Aqui você pode importar arquivos de música ou até fotos de partitura para tocar no app!",
      },
    },
    {
      id: "studio-lib-filters",
      target: "studio-lib-filters",
      placement: "bottom",
      copy: {
        title: "Filtros da Biblioteca",
        body: "Filtre rapidamente entre Todas, Minhas criações, músicas Ajustadas a partir de outras faixas e músicas Públicas de outros perfis.",
        kidsTitle: "Escolher o que Ver 🔍",
        kidsBody: "Use estas abinhas para encontrar suas músicas ou músicas públicas de outros perfis.",
      },
    },
    {
      id: "studio-lib-list",
      target: "studio-lib-list",
      placement: "top",
      copy: {
        title: "Suas Músicas e Permissões",
        body: "Nas suas próprias músicas você pode tocar, editar, alternar Privada/Pública, exportar e excluir. Em músicas oficiais ou públicas de outros perfis, o botão de cópia cria um fork seu (Copy-on-Save) sem alterar o original.",
        kidsTitle: "Cartões das Músicas 🎵",
        kidsBody: "Aqui você dá Play, treina em loop ou faz uma cópia sua para mudar as batidas sem estragar a original!",
      },
    },
  ],
};
