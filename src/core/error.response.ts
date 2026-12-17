const StatusCode = {
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    CONFLICT: 409
} as const

const ReasonStatusCode = {
    BAD_REQUEST: 'Bad request error',
    UNAUTHORIZED: 'Unauthorized error',
    FORBIDDEN: 'Forbidden error',
    CONFLICT: 'Conflict error'
} as const

class ErrorResponse extends Error {
    status: number

    constructor(message: string, status: number) {
        super(message)
        this.name = new.target.name
        this.status = status
    }
}

class ConflictRequestError extends ErrorResponse {
    constructor(
        message: string = ReasonStatusCode.CONFLICT,
        statusCode: number = StatusCode.CONFLICT
    ) {
        super(message, statusCode)
    }
}

class BadRequestError extends ErrorResponse {
    constructor(
        message: string = ReasonStatusCode.BAD_REQUEST,
        statusCode: number = StatusCode.BAD_REQUEST
    ) {
        super(message, statusCode)
    }
}

class AuthFailureError extends ErrorResponse {
    constructor(
        message: string = ReasonStatusCode.UNAUTHORIZED,
        statusCode: number = StatusCode.UNAUTHORIZED
    ) {
        super(message, statusCode)
    }
}

class ForbiddenError extends ErrorResponse {
    constructor(
        message: string = ReasonStatusCode.FORBIDDEN,
        statusCode: number = StatusCode.FORBIDDEN
    ) {
        super(message, statusCode)
    }
}

export {
    ErrorResponse,
    ConflictRequestError,
    BadRequestError,
    AuthFailureError,
    ForbiddenError,
    StatusCode,
    ReasonStatusCode
}
