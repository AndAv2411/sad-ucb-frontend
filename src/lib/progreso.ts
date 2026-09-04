import { ref } from 'vue'

/** true mientras hay una navegación de ruta en curso (lo togglean los hooks del router). */
export const navegando = ref(false)
