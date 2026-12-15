.class public final synthetic Ln/K;
.super Ljava/lang/Object;
.source "SourceFile"

# interfaces
.implements Ljava/lang/Runnable;


# instance fields
.field public final synthetic a:Ln/L;

.field public final synthetic b:Lf/q;

.field public final synthetic c:Ljava/lang/Runnable;


# direct methods
.method public synthetic constructor <init>(Ln/L;Lf/q;Ljava/lang/Runnable;)V
    .locals 0

    .line 1
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Ln/K;->a:Ln/L;

    iput-object p2, p0, Ln/K;->b:Lf/q;

    iput-object p3, p0, Ln/K;->c:Ljava/lang/Runnable;

    return-void
.end method


# virtual methods
.method public final run()V
    .locals 3

    .line 1
    iget-object v0, p0, Ln/K;->a:Ln/L;

    iget-object v1, p0, Ln/K;->b:Lf/q;

    iget-object v2, p0, Ln/K;->c:Ljava/lang/Runnable;

    invoke-static {v0, v1, v2}, Ln/L;->d(Ln/L;Lf/q;Ljava/lang/Runnable;)V

    return-void
.end method
