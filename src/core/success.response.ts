import type { Response } from 'express'

const StatusCode = {
    OK: 200,
    CREATED: 201
} as const

const ReasonStatusCode = {
    OK: 'Success',
    CREATED: 'Created'
} as const

class SuccessResponse<T = unknown> {
    message: string
    status: number
    metadata: T

    constructor({
        message,
        statusCode = StatusCode.OK,
        reasonStatusCode = ReasonStatusCode.OK,
        metadata = {} as T
    }: {
        message?: string
        statusCode?: number
        reasonStatusCode?: string
        metadata?: T
    }) {
        this.message = message ?? reasonStatusCode
        this.status = statusCode
        this.metadata = metadata
    }

    send(res: Response, headers: Record<string, string> = {}) {
        return res.set(headers).status(this.status).json(this)
    }
}

class OK<T = unknown> extends SuccessResponse<T> {
    constructor({ message, metadata }: { message?: string; metadata?: T }) {
        super({ message, metadata })
    }
}

class CREATED<T = unknown> extends SuccessResponse<T> {
    constructor({
        message,
        metadata,
        statusCode = StatusCode.CREATED,
        reasonStatusCode = ReasonStatusCode.CREATED
    }: {
        message?: string
        metadata?: T
        statusCode?: number
        reasonStatusCode?: string
    }) {
        super({ message, statusCode, reasonStatusCode, metadata })
    }
}

export { SuccessResponse, OK, CREATED, StatusCode, ReasonStatusCode }
