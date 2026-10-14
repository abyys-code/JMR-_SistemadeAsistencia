<?php

namespace App\Controllers;

use App\Core\Response;

abstract class BaseController
{
    protected function json($data, int $statusCode = 200): void
    {
        Response::json($data, $statusCode);
    }

    protected function success($data = [], string $message = 'Operación exitosa', int $statusCode = 200): void
    {
        Response::success($data, $message, $statusCode);
    }

    protected function error(string $message = 'Error en la solicitud', int $statusCode = 400, $errors = null): void
    {
        Response::error($message, $statusCode, $errors);
    }

    protected function getJsonInput(): array
    {
        $raw = file_get_contents('php://input');
        try {
            $object = json_decode($raw, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            Response::error('Envía un objeto JSON válido.', 400);
        }
        if (!is_object($object)) Response::error('La solicitud debe contener un objeto JSON.', 400);
        return json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    }
}
