// Países de origen frecuentes en una licorería (código ISO 3166-1 alfa-2, como lo guarda marca.pais_origen).
export const countries = [
  ['AR', 'Argentina'], ['AU', 'Australia'], ['BB', 'Barbados'], ['BE', 'Bélgica'], ['BR', 'Brasil'], ['CA', 'Canadá'],
  ['CL', 'Chile'], ['CN', 'China'], ['CO', 'Colombia'], ['CU', 'Cuba'], ['DE', 'Alemania'], ['DO', 'República Dominicana'],
  ['EC', 'Ecuador'], ['ES', 'España'], ['FR', 'Francia'], ['GB', 'Reino Unido (Escocia, Inglaterra)'], ['GT', 'Guatemala'],
  ['IE', 'Irlanda'], ['IT', 'Italia'], ['JM', 'Jamaica'], ['JP', 'Japón'], ['MX', 'México'], ['NI', 'Nicaragua'],
  ['NL', 'Países Bajos'], ['NZ', 'Nueva Zelanda'], ['PE', 'Perú'], ['PL', 'Polonia'], ['PR', 'Puerto Rico'], ['PT', 'Portugal'],
  ['RU', 'Rusia'], ['SE', 'Suecia'], ['US', 'Estados Unidos'], ['UY', 'Uruguay'], ['VE', 'Venezuela'], ['ZA', 'Sudáfrica'],
].sort((a, b) => a[1].localeCompare(b[1], 'es'));

export const countryName = code => countries.find(([c]) => c === code)?.[1] || code;
