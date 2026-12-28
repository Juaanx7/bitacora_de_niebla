export function BarraFinal({ alVerFinal }: { alVerFinal: () => void }) {
  return (
    <div className="barra-final" role="status">
      <p>Ya están todas las fotos.</p>
      <button type="button" onClick={alVerFinal}>
        Ver el final
      </button>
    </div>
  )
}
