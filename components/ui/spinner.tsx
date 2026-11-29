//Estiak

const Spinner = () => {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className="size-8 stroke-primary"
    >

      <g className="spinner-rotating">
        <circle
          cx="12"
          cy="12"
          r="9.5"
          fill="none"
          strokeWidth="2"
          className="spinner-circle"
        ></circle>
      </g>
    </svg>
  );
};

export default Spinner;
