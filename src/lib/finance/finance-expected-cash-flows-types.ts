import type { AccountsPayableAggregates } from "./accounts-payable-types";
import type { CentralSteeringQuery } from "./central-steering-query";
import type {
  CentralSteeringArSnapshot,
  CentralSteeringData,
} from "./finance-central-steering-service";
import type {
  ExpectedMetricContract,
  ExpectationMultiCurrencyEvaluation,
} from "./finance-expected-forecast-foundation";

export type ExpectedCashFlowsArDisplay = {
  readonly snapshot: CentralSteeringArSnapshot;
  readonly currencyCode: string;
  readonly showDominantOnlyNote: boolean;
};

export type ExpectedCashFlowsApDisplay = {
  readonly aggregates: AccountsPayableAggregates;
  readonly currencyCode: string;
  readonly showDominantOnlyNote: boolean;
};

export type ExpectedCashFlowsPageData = {
  readonly query: CentralSteeringQuery;
  readonly central: CentralSteeringData;
  readonly arDistinctCurrencyCodes: readonly string[];
  readonly expectationMixedCurrency: ExpectationMultiCurrencyEvaluation;
  readonly arDisplay: ExpectedCashFlowsArDisplay;
  readonly apDisplay: ExpectedCashFlowsApDisplay;
  readonly contracts: {
    readonly ar: ExpectedMetricContract;
    readonly ap: ExpectedMetricContract;
    readonly planned: ExpectedMetricContract;
    readonly observedCashIn: ExpectedMetricContract;
    readonly observedExecutedOutflow: ExpectedMetricContract;
  };
};
