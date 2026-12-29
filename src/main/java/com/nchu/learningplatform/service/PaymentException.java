package com.nchu.learningplatform.service;

public class PaymentException extends RuntimeException {

    public enum Reason {
        NOT_FOUND,
        BAD_REQUEST,
        CONFLICT,
        SERVICE_UNAVAILABLE,
        BAD_GATEWAY,
    }

    private final Reason reason;

    public PaymentException(Reason reason, String message) {
        super(message);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
