CREATE TABLE AgentPipeline (
    id           UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_AgentPipeline PRIMARY KEY DEFAULT NEWID(),
    user_id      UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_AgentPipeline_Users REFERENCES Users(id),
    dataset_id   UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_AgentPipeline_Dataset REFERENCES [Dataset](id),
    session_id   UNIQUEIDENTIFIER NULL CONSTRAINT FK_AgentPipeline_Session REFERENCES [Session](id),
    foundry_file_id      NVARCHAR(255)    NULL,
    name         NVARCHAR(255)    NULL,
    step         INT              NOT NULL,
    [Statistics] NVARCHAR(MAX)    NULL,         
    Profiling    NVARCHAR(MAX)    NULL,          
    Analysis     NVARCHAR(MAX)    NULL,          
    Execution    NVARCHAR(MAX)    NULL,           
    Summary      NVARCHAR(MAX)    NULL,         
    created_at   DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at   DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_AgentPipeline_json CHECK (
        ([Statistics] IS NULL OR ISJSON([Statistics]) = 1) AND
        (Profiling    IS NULL OR ISJSON(Profiling)    = 1) AND
        (Analysis   IS NULL OR ISJSON(Analysis)   = 1) AND
        (Execution  IS NULL OR ISJSON(Execution)  = 1) AND
        (Summary    IS NULL OR ISJSON(Summary)    = 1)
    )
);
GO

CREATE INDEX IX_AgentPipeline_session_id ON AgentPipeline(session_id);
GO