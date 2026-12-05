export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}>
      Retour
    </button>
  );
}
