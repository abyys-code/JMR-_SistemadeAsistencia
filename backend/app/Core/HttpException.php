<?php
namespace App\Core;

class HttpException extends \RuntimeException
{
    public int $status;
    public array $errors;
    public function __construct(string $message, int $status = 422, array $errors = [])
    {
        parent::__construct($message);
        $this->status = $status;
        $this->errors = $errors;
    }
}
