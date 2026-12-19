import type {
  CalculationErrorCode,
  CalculationErrorParams,
} from "@/types/calculation";

export class CalculationError extends Error {
  readonly code: CalculationErrorCode;
  readonly params: CalculationErrorParams;

  constructor(
    code: CalculationErrorCode,
    message: string,
    params: CalculationErrorParams = {}
  ) {
    super(message);
    this.name = "CalculationError";
    this.code = code;
    this.params = params;
  }
}

export function calculationError(
  code: CalculationErrorCode,
  message: string,
  params: CalculationErrorParams = {}
): CalculationError {
  return new CalculationError(code, message, params);
}
