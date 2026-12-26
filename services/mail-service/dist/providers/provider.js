export class ProviderError extends Error {
    code;
    retryable;
    constructor(message, code, retryable) {
        super(message);
        this.code = code;
        this.retryable = retryable;
    }
}
//# sourceMappingURL=provider.js.map