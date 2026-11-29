// Temporary: Plácido's own number for testing — swap for Madeleine's later.
const whatsappNumber = '34608413983';
const whatsappMessage = 'Hola Madeleine, me gustaría reservar una consulta.';
export const whatsappHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;
