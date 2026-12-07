import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SorriGo - Gestão Odontológica',
    short_name: 'SorriGo',
    description: 'Prontuário, fotos de pacientes e agenda odontológica',
    start_url: '/agenda',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#0f4c5c',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
